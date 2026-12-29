import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { EnrollStudentCommand } from '../../../classroom/application/commands/enroll-student/enroll-student.command';
import {
  AddPlanDiscountCommand,
  CancelParentSubscriptionCommand,
  ConnectPayPalCommand,
  ConnectStripeCommand,
  CreateSubscriptionPlanCommand,
  DeactivateSubscriptionPlanCommand,
  PauseParentSubscriptionCommand,
  ProcessBillingWebhookCommand,
  PurchaseAiTokenPackCommand,
  ResumeParentSubscriptionCommand,
  SetupOrgBillingCommand,
  SubscribeParentCommand,
  UpdateSubscriptionPlanCommand,
  UpgradeOrgTierCommand,
} from '../../application/commands';
import {
  BillingEventDto,
  GetBillingHistoryQuery,
  GetOrgAiQuotaQuery,
  GetOrgBillingAccountQuery,
  GetParentSubscriptionByIdQuery,
  GetParentSubscriptionsQuery,
  GetSubscriptionPlanQuery,
  ListOrgSubscriptionPlansQuery,
  OrgAiQuotaSummaryDto,
  OrgBillingAccountDto,
  ParentSubscriptionDto,
  SubscriptionPlanDto,
} from '../../application/queries';
import {
  AddPlanDiscountDto,
  AiTokenCheckoutIntentResponseDto,
  BatchTuitionCheckoutDto,
  BatchTuitionConfirmDto,
  BillingInvoiceDto,
  BillingPortalSessionResponseDto,
  ChangePlatformSubscriptionPlanDto,
  ConnectAccountSessionResponseDto,
  ConnectAccountStatusDto,
  ConnectPayPalDto,
  ConnectStripeDto,
  CreatePlatformSubscriptionIntentDto,
  CreateSetupIntentResponseDto,
  CreateSubscriptionPlanDto,
  CreateTuitionCheckoutIntentDto,
  DirectInviteLinkResponseDto,
  IssueRefundDto,
  OrgPayoutRecordDto,
  PaymentMethodsListResponseDto,
  PaymentTransactionDto,
  PlatformPlanCatalogResponseDto,
  PlatformSubscriptionActionResponseDto,
  PlatformSubscriptionIntentResponseDto,
  PurchaseAiTokenPackDto,
  RefundRecordDto,
  SavedPaymentMethodDto,
  SetupOrgBillingDto,
  SubscribeParentDto,
  TuitionCheckoutIntentResponseDto,
  UpdateSubscriptionPlanDto,
  UpgradeOrgTierDto,
} from '../dto';
import {
  BillingEventType,
  BillingInterval,
  calculateEnrollmentPrice,
  deriveFeatureKeysFromEntitlements,
  EnrollmentAcquisitionSource,
  ensureOrgBillingAccount,
  IOrgBillingAccountRepository,
  IPaymentGatewayPort,
  PaymentProvider,
  resolvePlatformFeeBps,
  TuitionClassFormat,
} from '../../domain';

@Injectable()
export class BillingService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly accountRepository: IOrgBillingAccountRepository,
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(IPaymentGatewayPort)
    private readonly paymentGateway?: IPaymentGatewayPort,
  ) {}

  async setupOrgBilling(orgId: string, dto: SetupOrgBillingDto): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new SetupOrgBillingCommand(orgId, dto.billingModel, dto.planTier),
    );
    return { id };
  }

  async getOrgBillingAccount(orgId: string): Promise<OrgBillingAccountDto> {
    // Reconcile any pending/past_due platform subscription that Stripe already activated
    // (critical in local dev without forwarded webhooks or if a webhook was delayed)
    await this.reconcilePendingPlatformSubscription(orgId);
    return this.queryBus.execute(new GetOrgBillingAccountQuery(orgId));
  }

  async reconcilePendingPlatformSubscription(
    orgId: string,
  ): Promise<{ activated: boolean; planTier?: string }> {
    if (!this.paymentGateway?.isConfigured()) {
      return { activated: false };
    }

    const sub = await this.prisma.orgPlatformSubscription.findUnique({
      where: { orgId },
      include: { platformPlan: true },
    });
    if (!sub?.stripeSubscriptionId) {
      return { activated: false };
    }

    const billingAccount = await this.prisma.orgBillingAccount.findUnique({
      where: { orgId },
      select: { planTier: true },
    });
    const alreadySynced =
      sub.status === 'active' &&
      billingAccount?.planTier === sub.platformPlan.tier;
    if (alreadySynced) {
      return { activated: true, planTier: sub.platformPlan.tier };
    }

    try {
      const live = await this.paymentGateway.retrieveSubscription(
        sub.stripeSubscriptionId,
      );
      const isPaidAndActive =
        live.status === 'active' ||
        live.status === 'trialing' ||
        live.latestInvoiceStatus === 'paid';
      if (!isPaidAndActive) {
        return { activated: false };
      }

      const periodEnd = live.currentPeriodEnd ?? sub.currentPeriodEnd;
      const periodStart = live.currentPeriodStart ?? sub.currentPeriodStart;

      await this.prisma.orgPlatformSubscription.update({
        where: { id: sub.id },
        data: {
          status: 'active',
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: live.cancelAtPeriodEnd,
        },
      });

      await this.prisma.orgBillingAccount.update({
        where: { orgId },
        data: {
          stripePlatformSubscriptionId: sub.stripeSubscriptionId,
          planTier: sub.platformPlan.tier,
          freeTierActive: sub.platformPlan.tier === 'free',
          currentPeriodEnd: periodEnd,
          cancelAtPeriodEnd: live.cancelAtPeriodEnd,
        },
      });

      await this.upgradeOrgTier(orgId, {
        tier: sub.platformPlan.tier as UpgradeOrgTierDto['tier'],
      });

      return { activated: true, planTier: sub.platformPlan.tier };
    } catch {
      return { activated: false };
    }
  }

  async ensureOrgStripeCustomer(orgId: string): Promise<string | null> {
    const account = await ensureOrgBillingAccount(orgId, this.accountRepository);
    if (account.stripeCustomerId) {
      return account.stripeCustomerId;
    }
    if (!this.paymentGateway?.isConfigured()) {
      return null;
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { name: true, publicContactEmail: true, ownerId: true },
    });
    if (!org) return null;

    let email = org.publicContactEmail ?? '';
    if (!email && org.ownerId) {
      const owner = await this.prisma.user.findUnique({
        where: { id: org.ownerId },
        select: { email: true },
      });
      email = owner?.email ?? '';
    }
    if (!email) {
      email = `billing+${orgId.slice(0, 8)}@eduvia.local`;
    }

    const customerId = await this.paymentGateway.createCustomer({
      email,
      name: org.name,
      orgId,
      entityType: 'organization',
      idempotencyKey: `cust_org_${orgId}`,
    });
    account.setStripeCustomerId(customerId);
    await this.accountRepository.save(account);
    return customerId;
  }

  async ensureUserStripeCustomer(userId: string): Promise<string | null> {
    const [user, parentProfile] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          stripeCustomerId: true,
        },
      }),
      this.prisma.parentProfile.findUnique({
        where: { userId },
        select: { id: true, stripeCustomerId: true },
      }),
    ]);

    if (!user) return null;

    const existingCustomerId =
      user.stripeCustomerId ?? parentProfile?.stripeCustomerId ?? null;
    if (existingCustomerId) {
      if (!user.stripeCustomerId) {
        await this.prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId: existingCustomerId },
        });
      }
      if (parentProfile && !parentProfile.stripeCustomerId) {
        await this.prisma.parentProfile.update({
          where: { id: parentProfile.id },
          data: { stripeCustomerId: existingCustomerId },
        });
      }
      return existingCustomerId;
    }

    if (!this.paymentGateway?.isConfigured()) return null;

    const fullName =
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      user.email;

    const customerId = await this.paymentGateway.createCustomer({
      email: user.email,
      name: fullName,
      userId,
      entityType: parentProfile ? 'parent' : undefined,
      metadata: parentProfile ? { parentProfileId: parentProfile.id } : undefined,
      idempotencyKey: `cust_user_${userId}`,
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: { stripeCustomerId: customerId },
    });
    if (parentProfile) {
      await this.prisma.parentProfile.update({
        where: { id: parentProfile.id },
        data: { stripeCustomerId: customerId },
      });
    }

    return customerId;
  }

  async ensureParentStripeCustomer(userId: string): Promise<string | null> {
    let profile = await this.prisma.parentProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      profile = await this.prisma.parentProfile.create({
        data: {
          id: randomUUID(),
          userId,
        },
      });
    }
    return this.ensureUserStripeCustomer(userId);
  }

  private async assertOrgBillingAccess(orgId: string, userId: string): Promise<void> {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { orgId, userId, status: 'active' },
      select: { id: true },
    });
    if (!membership) {
      throw new ForbiddenException(
        'Active organization membership is required to manage organization billing.',
      );
    }
  }

  async listUserPaymentMethods(userId: string): Promise<PaymentMethodsListResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      return { defaultPaymentMethodId: null, paymentMethods: [] };
    }
    const customerId = await this.ensureUserStripeCustomer(userId);
    if (!customerId) {
      return { defaultPaymentMethodId: null, paymentMethods: [] };
    }
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async createUserSetupIntent(userId: string): Promise<CreateSetupIntentResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureUserStripeCustomer(userId);
    if (!customerId) {
      throw new BadRequestException('Could not initialize billing customer for your account.');
    }
    return this.paymentGateway.createSetupIntent({
      customerId,
      metadata: { scope: 'user', userId },
    });
  }

  async confirmUserPaymentMethod(
    userId: string,
    paymentMethodId: string,
    setDefault = true,
  ): Promise<SavedPaymentMethodDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureUserStripeCustomer(userId);
    if (!customerId) {
      throw new BadRequestException('Could not initialize billing customer for your account.');
    }
    return this.paymentGateway.attachPaymentMethod({
      customerId,
      paymentMethodId,
      setDefault,
    });
  }

  async setDefaultUserPaymentMethod(
    userId: string,
    paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureUserStripeCustomer(userId);
    if (!customerId) {
      throw new BadRequestException('Could not initialize billing customer for your account.');
    }
    await this.paymentGateway.setDefaultPaymentMethod(customerId, paymentMethodId);
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async detachUserPaymentMethod(
    userId: string,
    paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureUserStripeCustomer(userId);
    if (!customerId) {
      throw new BadRequestException('Could not initialize billing customer for your account.');
    }
    await this.paymentGateway.detachPaymentMethod(customerId, paymentMethodId);
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async listOrgPaymentMethods(
    orgId: string,
    userId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    await this.assertOrgBillingAccess(orgId, userId);
    if (!this.paymentGateway?.isConfigured()) {
      return { defaultPaymentMethodId: null, paymentMethods: [] };
    }
    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      return { defaultPaymentMethodId: null, paymentMethods: [] };
    }
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async createOrgSetupIntent(
    orgId: string,
    userId: string,
  ): Promise<CreateSetupIntentResponseDto> {
    await this.assertOrgBillingAccess(orgId, userId);
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }
    return this.paymentGateway.createSetupIntent({
      customerId,
      metadata: { scope: 'organization', orgId, userId },
    });
  }

  async confirmOrgPaymentMethod(
    orgId: string,
    userId: string,
    paymentMethodId: string,
    setDefault = true,
  ): Promise<SavedPaymentMethodDto> {
    await this.assertOrgBillingAccess(orgId, userId);
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }
    return this.paymentGateway.attachPaymentMethod({
      customerId,
      paymentMethodId,
      setDefault,
    });
  }

  async setDefaultOrgPaymentMethod(
    orgId: string,
    userId: string,
    paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    await this.assertOrgBillingAccess(orgId, userId);
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }
    await this.paymentGateway.setDefaultPaymentMethod(customerId, paymentMethodId);
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async detachOrgPaymentMethod(
    orgId: string,
    userId: string,
    paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    await this.assertOrgBillingAccess(orgId, userId);
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }
    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }
    await this.paymentGateway.detachPaymentMethod(customerId, paymentMethodId);
    return this.paymentGateway.listCustomerPaymentMethods(customerId);
  }

  async getConnectStatus(orgId: string): Promise<ConnectAccountStatusDto> {
    const account = await ensureOrgBillingAccount(orgId, this.accountRepository);
    const stripeConfigured = Boolean(this.paymentGateway?.isConfigured());

    if (account.stripeAccountId && stripeConfigured && this.paymentGateway) {
      try {
        const live = await this.paymentGateway.retrieveConnectedAccount(
          account.stripeAccountId,
        );
        if (
          live.chargesEnabled !== account.connectChargesEnabled ||
          live.payoutsEnabled !== account.connectPayoutsEnabled ||
          live.detailsSubmitted !== account.connectDetailsSubmitted
        ) {
          account.updateConnectReadiness({
            chargesEnabled: live.chargesEnabled,
            payoutsEnabled: live.payoutsEnabled,
            detailsSubmitted: live.detailsSubmitted,
            requirementsDue: live.requirementsDue,
          });
          await this.accountRepository.save(account);
        }
      } catch {
        // Keep last-known database readiness if Stripe is transiently unavailable
      }
    }

    const feeOverrides = {
      customMarketplaceFeeBps: account.customMarketplaceFeeBps,
      customDirectInviteFeeBps: account.customDirectInviteFeeBps,
    };

    return {
      stripeAccountId: account.stripeAccountId,
      stripeConfigured,
      chargesEnabled: account.connectChargesEnabled,
      payoutsEnabled: account.connectPayoutsEnabled,
      detailsSubmitted: account.connectDetailsSubmitted,
      requirementsDue:
        (account.connectRequirementsDue as ConnectAccountStatusDto['requirementsDue']) ??
        null,
      marketplaceFeePercent:
        resolvePlatformFeeBps(
          account.planTier,
          EnrollmentAcquisitionSource.marketplace,
          feeOverrides,
        ) / 100,
      directInviteFeePercent:
        resolvePlatformFeeBps(
          account.planTier,
          EnrollmentAcquisitionSource.direct_invite,
          feeOverrides,
        ) / 100,
    };
  }

  async createConnectAccountSession(
    orgId: string,
  ): Promise<ConnectAccountSessionResponseDto> {
    const account = await ensureOrgBillingAccount(orgId, this.accountRepository);
    if (!this.paymentGateway) {
      throw new Error('Payment gateway is not available.');
    }

    let stripeAccountId = account.stripeAccountId;
    if (!stripeAccountId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: orgId },
        select: {
          name: true,
          publicContactEmail: true,
          country: true,
          supportedCountries: true,
          ownerId: true,
        },
      });

      let email = org?.publicContactEmail ?? undefined;
      if (!email && org?.ownerId) {
        const owner = await this.prisma.user.findUnique({
          where: { id: org.ownerId },
          select: { email: true },
        });
        email = owner?.email ?? undefined;
      }

      const stripeConnectCountries = new Set([
        'AU', 'AT', 'BE', 'BG', 'CA', 'HR', 'CY', 'CZ', 'DK', 'EE',
        'FI', 'FR', 'DE', 'GI', 'GR', 'HK', 'HU', 'IE', 'IT', 'JP',
        'LV', 'LI', 'LT', 'LU', 'MT', 'MX', 'NL', 'NZ', 'NO', 'PL',
        'PT', 'RO', 'SG', 'SK', 'SI', 'ES', 'SE', 'CH', 'TH', 'AE',
        'GB', 'US',
      ]);
      const supportedList = Array.isArray(org?.supportedCountries)
        ? (org.supportedCountries as string[])
        : [];
      const candidateCountries = [
        ...(org?.country ? [org.country] : []),
        ...supportedList,
      ]
        .map((c) => String(c).trim().toUpperCase())
        .filter((c) => c.length === 2);
      const stripeCountry = candidateCountries.find((c) =>
        stripeConnectCountries.has(c),
      );

      const created = await this.paymentGateway.createConnectedAccount({
        orgId,
        email,
        businessName: org?.name,
        country: stripeCountry,
        idempotencyKey: `connect_acct_v2_${orgId}`,
      });

      account.connectStripe(created.accountId);
      account.updateConnectReadiness({
        chargesEnabled: created.chargesEnabled,
        payoutsEnabled: created.payoutsEnabled,
        detailsSubmitted: created.detailsSubmitted,
        requirementsDue: created.requirementsDue,
      });
      await this.accountRepository.save(account);
      stripeAccountId = created.accountId;
    }

    return this.paymentGateway.createConnectAccountSession({
      accountId: stripeAccountId,
      components: {
        accountOnboarding: true,
        payouts: true,
        payments: true,
        notificationBanner: true,
      },
    });
  }

  async listOrgPayouts(orgId: string): Promise<OrgPayoutRecordDto[]> {
    const records = await this.prisma.orgPayoutRecord.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return records.map((r) => ({
      id: r.id,
      orgId: r.orgId,
      stripeAccountId: r.stripeAccountId,
      stripePayoutId: r.stripePayoutId,
      amount: r.amount,
      currency: r.currency,
      status: r.status,
      arrivalDate: r.arrivalDate,
      failureCode: r.failureCode,
      failureMessage: r.failureMessage,
      createdAt: r.createdAt,
    }));
  }

  async listOrgTransactions(orgId: string): Promise<PaymentTransactionDto[]> {
    const records = await this.prisma.paymentTransaction.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return records.map((r) => ({
      id: r.id,
      kind: r.kind,
      acquisitionSource: r.acquisitionSource,
      orgId: r.orgId,
      grossAmount: r.grossAmount,
      platformFeeAmount: r.platformFeeAmount,
      stripeProcessingFee: r.stripeProcessingFee,
      netAmount: r.netAmount,
      currency: r.currency,
      status: r.status,
      paidAt: r.paidAt,
      createdAt: r.createdAt,
    }));
  }

  async connectStripe(
    orgId: string,
    dto: ConnectStripeDto,
  ): Promise<{ accountId?: string; onboardingUrl?: string; success: boolean }> {
    if (dto.stripeAccountId) {
      await this.commandBus.execute(new ConnectStripeCommand(orgId, dto.stripeAccountId));
      return { accountId: dto.stripeAccountId, success: true };
    }

    if (this.paymentGateway) {
      const link = await this.paymentGateway.createConnectAccountLink({
        orgId,
        returnUrl:
          dto.returnUrl || `https://app.eduvia.local/orgs/${orgId}/billing?status=success`,
        refreshUrl:
          dto.refreshUrl || `https://app.eduvia.local/orgs/${orgId}/billing?status=refresh`,
      });
      await this.commandBus.execute(new ConnectStripeCommand(orgId, link.accountId));
      return { accountId: link.accountId, onboardingUrl: link.onboardingUrl, success: true };
    }

    return { success: false };
  }

  async connectPayPal(orgId: string, dto: ConnectPayPalDto): Promise<{ success: boolean }> {
    await this.commandBus.execute(new ConnectPayPalCommand(orgId, dto.merchantId));
    return { success: true };
  }

  async upgradeOrgTier(orgId: string, dto: UpgradeOrgTierDto): Promise<{ success: boolean }> {
    await this.commandBus.execute(new UpgradeOrgTierCommand(orgId, dto.tier));
    return { success: true };
  }

  async createSubscriptionPlan(
    orgId: string,
    dto: CreateSubscriptionPlanDto,
  ): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new CreateSubscriptionPlanCommand(
        orgId,
        dto.subjectId,
        dto.name,
        dto.priceAmount,
        dto.currency,
        dto.billingInterval,
        dto.lessonsPerInterval,
        dto.description,
        {
          appliesToAllSubjects: dto.appliesToAllSubjects,
          subjectIds: dto.subjectIds,
          lessonsPerWeek: dto.lessonsPerWeek,
          defaultFormat: dto.defaultFormat,
          allowOneOnOneUpgrade: dto.allowOneOnOneUpgrade,
          oneOnOneUpgradeAmount: dto.oneOnOneUpgradeAmount,
          allowExtraLessons: dto.allowExtraLessons,
          maxExtraLessonsPerWeek: dto.maxExtraLessonsPerWeek,
        },
      ),
    );
    return { id };
  }

  async updateSubscriptionPlan(
    orgId: string,
    planId: string,
    dto: UpdateSubscriptionPlanDto,
  ): Promise<{ success: boolean }> {
    await this.commandBus.execute(
      new UpdateSubscriptionPlanCommand(orgId, planId, {
        name: dto.name,
        description: dto.description,
        priceAmount: dto.priceAmount,
        currency: dto.currency,
        billingInterval: dto.billingInterval,
        lessonsPerWeek: dto.lessonsPerWeek,
        appliesToAllSubjects: dto.appliesToAllSubjects,
        subjectIds: dto.subjectIds,
        defaultFormat: dto.defaultFormat,
        allowOneOnOneUpgrade: dto.allowOneOnOneUpgrade,
        oneOnOneUpgradeAmount: dto.oneOnOneUpgradeAmount,
        allowExtraLessons: dto.allowExtraLessons,
        maxExtraLessonsPerWeek: dto.maxExtraLessonsPerWeek,
        isActive: dto.isActive,
      }),
    );
    return { success: true };
  }

  async listOrgSubscriptionPlans(
    orgId: string,
    activeOnly: boolean = false,
  ): Promise<SubscriptionPlanDto[]> {
    return this.queryBus.execute(new ListOrgSubscriptionPlansQuery(orgId, activeOnly));
  }

  async getSubscriptionPlan(planId: string): Promise<SubscriptionPlanDto> {
    return this.queryBus.execute(new GetSubscriptionPlanQuery(planId));
  }

  async deactivateSubscriptionPlan(orgId: string, planId: string): Promise<{ success: boolean }> {
    await this.commandBus.execute(new DeactivateSubscriptionPlanCommand(orgId, planId));
    return { success: true };
  }

  async addPlanDiscount(
    orgId: string,
    planId: string,
    dto: AddPlanDiscountDto,
  ): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new AddPlanDiscountCommand(
        orgId,
        planId,
        dto.type,
        dto.amount,
        dto.scope,
        dto.currency,
        dto.parentId,
        dto.expiresAt,
        dto.code,
      ),
    );
    return { id };
  }

  async subscribeParent(
    parentId: string,
    dto: SubscribeParentDto,
  ): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new SubscribeParentCommand(
        dto.orgId,
        dto.planId,
        parentId,
        dto.studentId,
        dto.provider,
        dto.providerSubscriptionId,
        dto.discountCode,
        dto.durationDays ?? 30,
        {
          subjectId: dto.subjectId,
          extraLessonsPerWeek: dto.extraLessonsPerWeek,
          selectedFormat: dto.selectedFormat,
          acquisitionSource: dto.acquisitionSource,
        },
      ),
    );
    return { id };
  }

  async getParentSubscriptions(parentId: string): Promise<ParentSubscriptionDto[]> {
    return this.queryBus.execute(new GetParentSubscriptionsQuery(parentId));
  }

  async getParentSubscriptionById(id: string): Promise<ParentSubscriptionDto> {
    return this.queryBus.execute(new GetParentSubscriptionByIdQuery(id));
  }

  async cancelSubscription(
    id: string,
    parentId?: string,
    reason?: string,
  ): Promise<{ success: boolean }> {
    await this.commandBus.execute(new CancelParentSubscriptionCommand(id, parentId, reason));
    return { success: true };
  }

  async pauseSubscription(id: string, parentId?: string): Promise<{ success: boolean }> {
    await this.commandBus.execute(new PauseParentSubscriptionCommand(id, parentId));
    return { success: true };
  }

  async resumeSubscription(id: string, parentId?: string): Promise<{ success: boolean }> {
    await this.commandBus.execute(new ResumeParentSubscriptionCommand(id, parentId));
    return { success: true };
  }

  async getBillingHistory(
    orgId: string,
    subscriptionId?: string,
    limit?: number,
  ): Promise<BillingEventDto[]> {
    return this.queryBus.execute(new GetBillingHistoryQuery(orgId, subscriptionId, limit));
  }

  async processWebhook(
    provider: PaymentProvider,
    providerEventId: string,
    eventType: BillingEventType,
    orgId: string,
    subscriptionId?: string,
    providerSubscriptionId?: string,
    amount?: number,
    currency?: string,
    metadata: Record<string, any> = {},
  ): Promise<{ id: string }> {
    const id = await this.commandBus.execute(
      new ProcessBillingWebhookCommand(
        provider,
        providerEventId,
        eventType,
        orgId,
        subscriptionId,
        providerSubscriptionId,
        amount,
        currency,
        metadata,
      ),
    );
    return { id };
  }

  async getOrgAiQuota(orgId: string): Promise<OrgAiQuotaSummaryDto> {
    return this.queryBus.execute(new GetOrgAiQuotaQuery(orgId));
  }

  async purchaseAiTokenPack(orgId: string, dto: PurchaseAiTokenPackDto) {
    return this.commandBus.execute(
      new PurchaseAiTokenPackCommand(
        orgId,
        dto.packId,
        dto.customTokens,
        dto.paymentReference,
      ),
    );
  }

  async getPlanCatalog(): Promise<PlatformPlanCatalogResponseDto> {
    const [plans, packs] = await Promise.all([
      this.prisma.platformPlan.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.aiTokenPack.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { tokens: 'asc' }],
      }),
    ]);

    return {
      tiers: plans.map((plan) => {
        const ent = (plan.entitlements ?? {}) as Record<string, unknown>;
        const features = Array.isArray(plan.features)
          ? plan.features.map((f) => String(f))
          : [];
        const storedKeys = Array.isArray(plan.featureKeys)
          ? plan.featureKeys.map((k) => String(k))
          : null;

        const base = {
          planTier: plan.tier,
          name: plan.name,
          tagline: plan.tagline ?? '',
          monthlyPriceUsd:
            plan.monthlyPriceAmount !== null
              ? Math.round(plan.monthlyPriceAmount / 100)
              : null,
          yearlyPriceUsd:
            plan.yearlyPriceAmount !== null
              ? Math.round(plan.yearlyPriceAmount / 100)
              : null,
          yearlyDiscountPercent: plan.yearlyDiscountPercent,
          popular: plan.popular,
          aiFeaturesEnabled: Boolean(ent.aiFeaturesEnabled),
          aiOrchestrationEnabled: Boolean(ent.aiOrchestrationEnabled),
          aiAssistedTeachingEnabled: Boolean(ent.aiAssistedTeachingEnabled),
          aiLessonPlansEnabled: Boolean(ent.aiLessonPlansEnabled),
          advancedBoardEnabled: Boolean(ent.advancedBoardEnabled),
          advancedBoardFeatures: Array.isArray(ent.advancedBoardFeatures)
            ? ent.advancedBoardFeatures.map((f) => String(f))
            : [],
          monthlyAiTokenLimit: Number(ent.monthlyAiTokenLimit ?? 0),
          maxAiModelTier: String(ent.maxAiModelTier ?? 'low') as
            | 'low'
            | 'medium'
            | 'high',
          maxTeachers:
            ent.maxTeachers === null || ent.maxTeachers === undefined
              ? null
              : Number(ent.maxTeachers),
          maxEnrolledStudents:
            ent.maxEnrolledStudents === null || ent.maxEnrolledStudents === undefined
              ? null
              : Number(ent.maxEnrolledStudents),
          maxClassrooms:
            ent.maxClassrooms === null || ent.maxClassrooms === undefined
              ? null
              : Number(ent.maxClassrooms),
          maxStudentsPerClassroom:
            ent.maxStudentsPerClassroom === null ||
            ent.maxStudentsPerClassroom === undefined
              ? null
              : Number(ent.maxStudentsPerClassroom),
          maxSubjects:
            ent.maxSubjects === null || ent.maxSubjects === undefined
              ? null
              : Number(ent.maxSubjects),
          maxSupportedCountries:
            ent.maxSupportedCountries === null ||
            ent.maxSupportedCountries === undefined
              ? null
              : Number(ent.maxSupportedCountries),
          analyticsEnabled: Boolean(ent.analyticsEnabled),
          customBrandingEnabled: Boolean(ent.customBrandingEnabled),
          directParentInviteEnabled: Boolean(ent.directParentInviteEnabled),
          marketplaceFeePercent: plan.marketplaceFeeBps / 100,
          directInviteFeePercent: plan.directInviteFeeBps / 100,
        };

        return {
          ...base,
          features,
          featureKeys:
            storedKeys ?? deriveFeatureKeysFromEntitlements(base),
          stripeProductId: plan.stripeProductId,
          stripeMonthlyPriceId: plan.stripeMonthlyPriceId,
          stripeYearlyPriceId: plan.stripeYearlyPriceId,
        };
      }),
      topUpPacks: packs.map((pack) => ({
        id: pack.id,
        label: pack.label,
        tokens: pack.tokens,
        priceUsdCents: pack.priceUsdCents,
        stripeProductId: pack.stripeProductId,
        stripePriceId: pack.stripePriceId,
      })),
    };
  }

  private getInviteSecret(): string {
    return (
      process.env.JWT_SECRET?.trim() ||
      process.env.STRIPE_SECRET_KEY?.trim() ||
      'eduvia-direct-invite-secret'
    );
  }

  private signDirectInviteToken(orgId: string): string {
    const payload = Buffer.from(orgId, 'utf8').toString('base64url');
    const sig = createHmac('sha256', this.getInviteSecret())
      .update(payload)
      .digest('base64url')
      .slice(0, 24);
    return `${payload}.${sig}`;
  }

  private verifyDirectInviteToken(orgId: string, token?: string | null): boolean {
    if (!token) return false;
    const parts = token.trim().split('.');
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expectedSig = createHmac('sha256', this.getInviteSecret())
      .update(payload)
      .digest('base64url')
      .slice(0, 24);

    try {
      const a = Buffer.from(sig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
      const decodedOrgId = Buffer.from(payload, 'base64url').toString('utf8');
      return decodedOrgId === orgId;
    } catch {
      return false;
    }
  }

  async createDirectInviteLink(
    orgId: string,
  ): Promise<DirectInviteLinkResponseDto> {
    const [org, account] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { slug: true },
      }),
      ensureOrgBillingAccount(orgId, this.accountRepository),
    ]);
    if (!org) {
      throw new NotFoundException(`Organization ${orgId} not found.`);
    }

    const directInviteFeeBps = resolvePlatformFeeBps(
      account.planTier,
      EnrollmentAcquisitionSource.direct_invite,
      {
        customMarketplaceFeeBps: account.customMarketplaceFeeBps,
        customDirectInviteFeeBps: account.customDirectInviteFeeBps,
      },
    );

    return {
      inviteToken: this.signDirectInviteToken(orgId),
      orgId,
      slug: org.slug ?? null,
      directInviteFeePercent: directInviteFeeBps / 100,
    };
  }

  async createPlatformSubscriptionCheckoutIntent(
    orgId: string,
    dto: CreatePlatformSubscriptionIntentDto,
  ): Promise<PlatformSubscriptionIntentResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const plan = await this.prisma.platformPlan.findUnique({
      where: { tier: dto.tier },
    });
    if (!plan || !plan.isActive) {
      throw new NotFoundException(`Platform plan '${dto.tier}' is not available.`);
    }

    const priceId =
      dto.billingCycle === 'yearly'
        ? plan.stripeYearlyPriceId
        : plan.stripeMonthlyPriceId;
    if (!priceId) {
      throw new BadRequestException(
        `Stripe price is not configured for ${dto.tier} (${dto.billingCycle}). Run sync-platform-plans first.`,
      );
    }

    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }

    const result = await this.paymentGateway.createPlatformSubscriptionIntent({
      customerId,
      priceId,
      paymentMethodId: dto.paymentMethodId,
      metadata: {
        kind: 'org_platform_subscription',
        orgId,
        platformPlanId: plan.id,
        planTier: dto.tier,
        billingCycle: dto.billingCycle,
      },
      idempotencyKey: `org_sub_intent_${orgId}_${dto.tier}_${dto.billingCycle}_${Math.floor(Date.now() / 15000)}`,
    });

    const isPaidNow = result.paymentStatus === 'succeeded';
    const subData = {
      platformPlanId: plan.id,
      billingCycle: dto.billingCycle,
      stripeSubscriptionId: result.stripeSubscriptionId,
      stripeCustomerId: customerId,
      status: (isPaidNow ? 'active' : 'past_due') as 'active' | 'past_due',
      cancelAtPeriodEnd: false,
      currentPeriodStart: result.currentPeriodStart,
      currentPeriodEnd: result.currentPeriodEnd,
    };

    let subRecord;
    try {
      subRecord = await this.prisma.orgPlatformSubscription.upsert({
        where: { orgId },
        create: {
          id: randomUUID(),
          orgId,
          ...subData,
        },
        update: subData,
      });
    } catch (err: unknown) {
      // Handle concurrent checkout-intent race (Prisma P2002 on org_id unique key)
      if ((err as { code?: string })?.code === 'P2002') {
        subRecord = await this.prisma.orgPlatformSubscription.update({
          where: { orgId },
          data: subData,
        });
      } else {
        throw err;
      }
    }

    if (isPaidNow) {
      await this.reconcilePendingPlatformSubscription(orgId);
    }

    return {
      subscriptionId: subRecord.id,
      stripeSubscriptionId: result.stripeSubscriptionId,
      clientSecret: result.clientSecret,
      amountDue: result.amountDue,
      currency: result.currency,
      tier: dto.tier,
      billingCycle: dto.billingCycle,
      paymentStatus: result.paymentStatus,
      requiresAction: result.requiresAction,
      activated: isPaidNow,
    };
  }

  async changePlatformSubscriptionPlan(
    orgId: string,
    dto: ChangePlatformSubscriptionPlanDto,
  ): Promise<PlatformSubscriptionActionResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const existingSub = await this.prisma.orgPlatformSubscription.findUnique({
      where: { orgId },
    });
    if (!existingSub?.stripeSubscriptionId) {
      throw new BadRequestException(
        'No active platform subscription found. Start a new subscription checkout instead.',
      );
    }

    const plan = await this.prisma.platformPlan.findUnique({
      where: { tier: dto.tier },
    });
    const newPriceId =
      dto.billingCycle === 'yearly'
        ? plan?.stripeYearlyPriceId
        : plan?.stripeMonthlyPriceId;
    if (!plan || !newPriceId) {
      throw new BadRequestException(
        `Stripe price not configured for ${dto.tier} (${dto.billingCycle}).`,
      );
    }

    const updated = await this.paymentGateway.updateSubscriptionPlan({
      stripeSubscriptionId: existingSub.stripeSubscriptionId,
      newPriceId,
      prorationBehavior: 'always_invoice',
    });

    await this.prisma.orgPlatformSubscription.update({
      where: { id: existingSub.id },
      data: {
        platformPlanId: plan.id,
        billingCycle: dto.billingCycle,
        cancelAtPeriodEnd: false,
        ...(updated.currentPeriodEnd
          ? { currentPeriodEnd: updated.currentPeriodEnd }
          : {}),
      },
    });

    await this.upgradeOrgTier(orgId, { tier: dto.tier as UpgradeOrgTierDto['tier'] });

    return {
      stripeSubscriptionId: updated.stripeSubscriptionId,
      status: updated.status,
      cancelAtPeriodEnd: false,
      currentPeriodEnd: updated.currentPeriodEnd,
    };
  }

  async setPlatformSubscriptionCancelAtPeriodEnd(
    orgId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<PlatformSubscriptionActionResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const existingSub = await this.prisma.orgPlatformSubscription.findUnique({
      where: { orgId },
    });
    if (!existingSub?.stripeSubscriptionId) {
      throw new NotFoundException('No active platform subscription found for this organization.');
    }

    const updated = await this.paymentGateway.setSubscriptionCancelAtPeriodEnd({
      stripeSubscriptionId: existingSub.stripeSubscriptionId,
      cancelAtPeriodEnd,
    });

    await Promise.all([
      this.prisma.orgPlatformSubscription.update({
        where: { id: existingSub.id },
        data: { cancelAtPeriodEnd: updated.cancelAtPeriodEnd },
      }),
      this.prisma.orgBillingAccount.update({
        where: { orgId },
        data: { cancelAtPeriodEnd: updated.cancelAtPeriodEnd },
      }),
    ]);

    return {
      stripeSubscriptionId: updated.stripeSubscriptionId,
      status: existingSub.status,
      cancelAtPeriodEnd: updated.cancelAtPeriodEnd,
      currentPeriodEnd: updated.currentPeriodEnd,
    };
  }

  async createBillingPortalSession(
    orgId: string,
    returnUrl?: string,
  ): Promise<BillingPortalSessionResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }

    const resolvedReturnUrl =
      returnUrl?.trim() ||
      `${process.env.FRONTEND_APP_URL || process.env.FRONTEND_URL || 'https://app.eduvia.name.ng'}/`;

    return this.paymentGateway.createBillingPortalSession({
      customerId,
      returnUrl: resolvedReturnUrl,
    });
  }

  async createAiTokenCheckoutIntent(
    orgId: string,
    packId: string,
    paymentMethodId?: string,
  ): Promise<AiTokenCheckoutIntentResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const pack = await this.prisma.aiTokenPack.findUnique({
      where: { id: packId },
    });
    if (!pack || !pack.isActive) {
      throw new NotFoundException(`AI token pack '${packId}' not found.`);
    }

    const customerId = await this.ensureOrgStripeCustomer(orgId);
    if (!customerId) {
      throw new BadRequestException('Could not provision Stripe customer for organization.');
    }

    const result = await this.paymentGateway.createOneTimePaymentIntent({
      customerId,
      amountMinor: pack.priceUsdCents,
      currency: 'USD',
      description: `Eduvia ${pack.label} (${pack.tokens.toLocaleString()} tokens)`,
      paymentMethodId,
      metadata: {
        kind: 'ai_token_top_up',
        orgId,
        packId: pack.id,
        tokens: String(pack.tokens),
      },
      idempotencyKey: `ai_pack_${orgId}_${pack.id}_${Math.floor(Date.now() / 15000)}`,
    });

    return {
      paymentIntentId: result.paymentIntentId,
      clientSecret: result.clientSecret,
      amount: result.amount,
      currency: result.currency,
      tokens: pack.tokens,
      packId: pack.id,
      paymentStatus: result.paymentStatus,
      requiresAction: result.requiresAction,
    };
  }

  async listOrgInvoices(orgId: string): Promise<BillingInvoiceDto[]> {
    const rows = await this.prisma.billingInvoice.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((row) => ({
      id: row.id,
      stripeInvoiceId: row.stripeInvoiceId,
      invoiceNumber: row.invoiceNumber,
      kind: row.kind,
      status: row.status,
      total: row.total,
      amountPaid: row.amountPaid,
      currency: row.currency,
      hostedInvoiceUrl: row.hostedInvoiceUrl,
      invoicePdfUrl: row.invoicePdfUrl,
      paidAt: row.paidAt,
      createdAt: row.createdAt,
    }));
  }

  async issueOrgTransactionRefund(
    orgId: string,
    txId: string,
    dto: IssueRefundDto,
  ): Promise<RefundRecordDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const tx = await this.prisma.paymentTransaction.findFirst({
      where: { id: txId, orgId },
    });
    if (!tx || !tx.stripePaymentIntentId) {
      throw new NotFoundException(
        `Refundable Stripe payment transaction '${txId}' not found for this organization.`,
      );
    }

    const refund = await this.paymentGateway.issueRefund({
      paymentIntentId: tx.stripePaymentIntentId,
      amountMinor: dto.amountMinor,
      reason: dto.reason,
      reverseTransfer: false,
      refundApplicationFee: false,
      idempotencyKey: `refund_${tx.id}_${dto.amountMinor ?? 'full'}`,
    });

    const record = await this.prisma.refundRecord.upsert({
      where: { stripeRefundId: refund.stripeRefundId },
      create: {
        id: randomUUID(),
        paymentTransactionId: tx.id,
        orgId,
        stripeRefundId: refund.stripeRefundId,
        amount: refund.amount,
        currency: refund.currency,
        reason: dto.reason ?? null,
        status: refund.status,
      },
      update: {
        status: refund.status,
      },
    });

    return {
      id: record.id,
      paymentTransactionId: record.paymentTransactionId,
      stripeRefundId: record.stripeRefundId,
      amount: record.amount,
      currency: record.currency,
      status: record.status,
      reason: record.reason,
      createdAt: record.createdAt,
    };
  }

  async createTuitionCheckoutIntent(
    parentUserId: string,
    dto: CreateTuitionCheckoutIntentDto,
  ): Promise<TuitionCheckoutIntentResponseDto> {
    if (!this.paymentGateway?.isConfigured()) {
      throw new ServiceUnavailableException('Stripe is not configured on this server.');
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id: dto.planId },
      include: { discounts: { where: { isActive: true } } },
    });
    if (!plan || plan.orgId !== dto.orgId || !plan.isActive) {
      throw new NotFoundException(`Active tuition plan '${dto.planId}' not found.`);
    }

    const orgAccount = await ensureOrgBillingAccount(dto.orgId, this.accountRepository);

    const parentCustomerId = await this.ensureParentStripeCustomer(parentUserId);
    if (!parentCustomerId) {
      throw new BadRequestException(
        'Parent billing profile not found. Please complete parent onboarding first.',
      );
    }

    const extraLessonsPerWeek = dto.extraLessonsPerWeek ?? 0;
    const selectedFormat = (dto.selectedFormat ?? plan.defaultFormat) as TuitionClassFormat;

    const breakdown = calculateEnrollmentPrice({
      basePriceMinor: plan.priceAmount,
      baseLessonsPerWeek: plan.lessonsPerWeek,
      billingInterval: plan.billingInterval as BillingInterval,
      extraLessonsPerWeek,
      maxExtraLessonsPerWeek: plan.maxExtraLessonsPerWeek,
      allowExtraLessons: plan.allowExtraLessons,
      selectedFormat,
      defaultFormat: plan.defaultFormat as TuitionClassFormat,
      allowOneOnOneUpgrade: plan.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmountMinor: plan.oneOnOneUpgradeAmount,
    });

    const isDirectInvite = this.verifyDirectInviteToken(dto.orgId, dto.inviteToken);
    const acquisitionSource = isDirectInvite
      ? EnrollmentAcquisitionSource.direct_invite
      : EnrollmentAcquisitionSource.marketplace;

    const appliedPlatformFeeBps = resolvePlatformFeeBps(
      orgAccount.planTier,
      acquisitionSource,
      {
        customMarketplaceFeeBps: orgAccount.customMarketplaceFeeBps,
        customDirectInviteFeeBps: orgAccount.customDirectInviteFeeBps,
      },
    );

    const matchedDiscount = dto.discountCode?.trim()
      ? plan.discounts.find(
          (d) =>
            d.code?.toLowerCase() === dto.discountCode?.trim().toLowerCase() &&
            (!d.expiresAt || d.expiresAt > new Date()),
        )
      : undefined;

    const result = await this.paymentGateway.createTuitionSubscriptionIntent({
      customerId: parentCustomerId,
      currency: plan.currency,
      interval: plan.billingInterval as BillingInterval,
      basePriceId: plan.stripePriceId,
      baseProductId: plan.stripeProductId,
      baseName: plan.name,
      baseAmountMinor: plan.priceAmount,
      extraLessonsAmountMinor: breakdown.extraLessonsCostMinor,
      extraLessonsLabel: `+${extraLessonsPerWeek} extra lesson(s)/week`,
      oneOnOneAmountMinor: breakdown.formatUpgradeCostMinor,
      oneOnOneLabel: '1-on-1 private instruction upgrade',
      stripeCouponId: matchedDiscount?.stripeCouponId ?? null,
      paymentMethodId: dto.paymentMethodId,
      metadata: {
        kind: 'parent_tuition',
        orgId: dto.orgId,
        planId: plan.id,
        parentId: parentUserId,
        studentId: dto.studentId,
        subjectId: dto.subjectId,
        acquisitionSource,
        appliedPlatformFeeBps: String(appliedPlatformFeeBps),
      },
      idempotencyKey: `tuition_sub_${parentUserId}_${dto.studentId}_${dto.subjectId}_${Math.floor(Date.now() / 15000)}`,
    });

    const isPaidNow = result.paymentStatus === 'succeeded';
    const subStatus = (isPaidNow ? 'active' : 'past_due') as 'active' | 'past_due';

    const subRecord = await this.prisma.parentSubscription.upsert({
      where: {
        parentId_studentId_subjectId_orgId: {
          parentId: parentUserId,
          studentId: dto.studentId,
          subjectId: dto.subjectId,
          orgId: dto.orgId,
        },
      },
      create: {
        id: randomUUID(),
        orgId: dto.orgId,
        planId: plan.id,
        parentId: parentUserId,
        studentId: dto.studentId,
        subjectId: dto.subjectId,
        provider: 'stripe',
        providerSubscriptionId: result.stripeSubscriptionId,
        stripeCustomerId: parentCustomerId,
        acquisitionSource,
        appliedPlatformFeeBps,
        extraLessonsPerWeek,
        selectedFormat,
        totalLessonsPerWeek: breakdown.totalLessonsPerWeek,
        totalLessonsPerInterval: breakdown.totalLessonsPerInterval,
        status: subStatus,
        discountId: matchedDiscount?.id ?? null,
        effectivePriceAmount: breakdown.totalPriceMinor,
        currentPeriodStart: result.currentPeriodStart,
        currentPeriodEnd: result.currentPeriodEnd,
        cancelAtPeriodEnd: false,
      },
      update: {
        planId: plan.id,
        providerSubscriptionId: result.stripeSubscriptionId,
        stripeCustomerId: parentCustomerId,
        acquisitionSource,
        appliedPlatformFeeBps,
        extraLessonsPerWeek,
        selectedFormat,
        totalLessonsPerWeek: breakdown.totalLessonsPerWeek,
        totalLessonsPerInterval: breakdown.totalLessonsPerInterval,
        status: subStatus,
        discountId: matchedDiscount?.id ?? null,
        effectivePriceAmount: breakdown.totalPriceMinor,
        currentPeriodStart: result.currentPeriodStart,
        currentPeriodEnd: result.currentPeriodEnd,
        cancelAtPeriodEnd: false,
      },
    });

    return {
      subscriptionId: subRecord.id,
      stripeSubscriptionId: result.stripeSubscriptionId,
      clientSecret: result.clientSecret,
      amountDue: result.amountDue || breakdown.totalPriceMinor,
      currency: result.currency || plan.currency,
      acquisitionSource,
      appliedPlatformFeeBps,
      basePriceMinor: plan.priceAmount,
      extraLessonsCostMinor: breakdown.extraLessonsCostMinor,
      oneOnOneCostMinor: breakdown.formatUpgradeCostMinor,
      totalPriceMinor: breakdown.totalPriceMinor,
      totalLessonsPerWeek: breakdown.totalLessonsPerWeek,
      totalLessonsPerInterval: breakdown.totalLessonsPerInterval,
      paymentStatus: result.paymentStatus,
      requiresAction: result.requiresAction,
    };
  }

  async createBatchTuitionCheckout(
    parentUserId: string,
    dto: BatchTuitionCheckoutDto,
  ) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Select at least one child enrollment to check out.');
    }

    const parentProfile = await this.prisma.parentProfile.findFirst({
      where: { userId: parentUserId },
      select: { id: true },
    });
    const validParentIds = parentProfile
      ? [parentUserId, parentProfile.id]
      : [parentUserId];
    const ownedChildren = await this.prisma.studentProfile.findMany({
      where: {
        parentId: { in: validParentIds },
        id: { in: dto.items.map((i) => i.studentId) },
      },
      select: { id: true },
    });
    const ownedSet = new Set(ownedChildren.map((c) => c.id));
    for (const item of dto.items) {
      if (!ownedSet.has(item.studentId)) {
        throw new ForbiddenException(
          `Student profile '${item.studentId}' does not belong to your parent account.`,
        );
      }
    }

    const results = [];
    for (const item of dto.items) {
      const checkout = await this.createTuitionCheckoutIntent(parentUserId, {
        ...item,
        paymentMethodId: dto.paymentMethodId,
      });
      if (checkout.paymentStatus === 'succeeded' && item.classroomId) {
        await this.commandBus.execute(
          new EnrollStudentCommand({
            classroomId: item.classroomId,
            studentId: item.studentId,
            orgId: item.orgId,
            actorUserId: parentUserId,
            enforceTeacherOwnership: false,
          }),
        );
      }
      results.push({
        ...checkout,
        studentId: item.studentId,
        orgId: item.orgId,
        planId: item.planId,
        subjectId: item.subjectId,
        classroomId: item.classroomId ?? null,
      });
    }

    const totalAmountMinor = results.reduce(
      (sum, item) => sum + (item.amountDue || item.totalPriceMinor),
      0,
    );
    const currency = results[0]?.currency ?? 'USD';
    const allPaid = results.every((r) => r.paymentStatus === 'succeeded');

    return {
      currency,
      totalAmountMinor,
      allPaid,
      items: results,
    };
  }

  async confirmBatchTuitionCheckout(
    parentUserId: string,
    dto: BatchTuitionConfirmDto,
  ) {
    if (!dto.subscriptionIds || dto.subscriptionIds.length === 0) {
      return { confirmed: 0, subscriptions: [] };
    }

    const subs = await this.prisma.parentSubscription.findMany({
      where: {
        id: { in: dto.subscriptionIds },
        parentId: parentUserId,
      },
    });

    const updated = [];
    for (const sub of subs) {
      if (
        this.paymentGateway?.isConfigured() &&
        sub.providerSubscriptionId
      ) {
        const live = await this.paymentGateway.retrieveSubscription(
          sub.providerSubscriptionId,
        );
        const paid =
          live.status === 'active' ||
          live.status === 'trialing' ||
          live.latestInvoiceStatus === 'paid';
        if (!paid) {
          throw new BadRequestException(
            `Tuition payment for subscription '${sub.id}' has not completed yet (${live.status}).`,
          );
        }
      }
      const next = await this.prisma.parentSubscription.update({
        where: { id: sub.id },
        data: { status: 'active' },
      });
      updated.push(next.id);
    }

    return {
      confirmed: updated.length,
      subscriptionIds: updated,
    };
  }

  async listParentInvoices(parentUserId: string) {
    const invoices = await this.prisma.billingInvoice.findMany({
      where: { payerUserId: parentUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return invoices.map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoiceNumber ?? `INV-${inv.id.slice(0, 8).toUpperCase()}`,
      childName: '',
      orgName: '',
      subjectName: '',
      amount: (inv.amountPaid || inv.total) / 100,
      currency: inv.currency,
      date: (inv.paidAt ?? inv.createdAt).toISOString(),
      status: inv.status,
      hostedInvoiceUrl: inv.hostedInvoiceUrl,
      invoicePdfUrl: inv.invoicePdfUrl,
    }));
  }
}
