import { Inject, Injectable, Optional } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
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
  ConnectAccountSessionResponseDto,
  ConnectAccountStatusDto,
  ConnectPayPalDto,
  ConnectStripeDto,
  CreateSubscriptionPlanDto,
  OrgPayoutRecordDto,
  PaymentTransactionDto,
  PlatformPlanCatalogResponseDto,
  PurchaseAiTokenPackDto,
  SetupOrgBillingDto,
  SubscribeParentDto,
  UpdateSubscriptionPlanDto,
  UpgradeOrgTierDto,
} from '../dto';
import {
  BillingEventType,
  deriveFeatureKeysFromEntitlements,
  EnrollmentAcquisitionSource,
  ensureOrgBillingAccount,
  IOrgBillingAccountRepository,
  IPaymentGatewayPort,
  PaymentProvider,
  resolvePlatformFeeBps,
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
    return this.queryBus.execute(new GetOrgBillingAccountQuery(orgId));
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

  async ensureParentStripeCustomer(userId: string): Promise<string | null> {
    const profile = await this.prisma.parentProfile.findUnique({
      where: { userId },
    });
    if (!profile) return null;
    if (profile.stripeCustomerId) return profile.stripeCustomerId;
    if (!this.paymentGateway?.isConfigured()) return null;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, firstName: true, lastName: true },
    });
    if (!user) return null;

    const fullName =
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() || user.email;

    const customerId = await this.paymentGateway.createCustomer({
      email: user.email,
      name: fullName,
      userId,
      entityType: 'parent',
      metadata: { parentProfileId: profile.id },
      idempotencyKey: `cust_parent_${userId}`,
    });

    await this.prisma.parentProfile.update({
      where: { id: profile.id },
      data: { stripeCustomerId: customerId },
    });

    return customerId;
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
        select: { name: true, publicContactEmail: true, country: true, ownerId: true },
      });

      let email = org?.publicContactEmail ?? undefined;
      if (!email && org?.ownerId) {
        const owner = await this.prisma.user.findUnique({
          where: { id: org.ownerId },
          select: { email: true },
        });
        email = owner?.email ?? undefined;
      }

      const created = await this.paymentGateway.createConnectedAccount({
        orgId,
        email,
        businessName: org?.name,
        country: org?.country && org.country.length === 2 ? org.country : undefined,
        idempotencyKey: `connect_acct_${orgId}`,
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
}
