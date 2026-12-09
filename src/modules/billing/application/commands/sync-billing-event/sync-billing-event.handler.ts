import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, Optional } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import { SyncBillingEventCommand } from './sync-billing-event.command';
import {
  BillingInterval,
  ensureOrgBillingAccount,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  IPaymentGatewayPort,
  ISubscriptionPlanRepository,
} from '../../../domain';

@CommandHandler(SyncBillingEventCommand)
export class SyncBillingEventHandler
  implements ICommandHandler<SyncBillingEventCommand, void>
{
  private readonly logger = new Logger(SyncBillingEventHandler.name);

  constructor(
    private readonly paymentGateway: IPaymentGatewayPort,
    private readonly planRepository: ISubscriptionPlanRepository,
    private readonly orgBillingRepository: IOrgBillingAccountRepository,
    private readonly prisma: PrismaService,
    @Optional()
    private readonly tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
  ) {}

  async execute(command: SyncBillingEventCommand): Promise<void> {
    const { payload } = command;
    try {
      if (payload.type === 'plan-created') {
        await this.handlePlanCreated(payload.data, payload.correlationId);
      } else if (payload.type === 'org-created' || payload.type === 'account-created') {
        await this.handleOrgCustomerProvisioning(payload.data);
      } else if (payload.type === 'parent-created') {
        await this.handleParentCustomerProvisioning(payload.data);
      }
    } catch (error) {
      this.logger.error(
        `Error executing SyncBillingEventHandler (${payload.type}): ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }

  private async handlePlanCreated(
    data: Record<string, unknown>,
    correlationId?: string,
  ): Promise<void> {
    const planId = String(data.planId ?? '');
    const priceAmount = Number(data.priceAmount ?? 0);
    if (!planId || priceAmount <= 0 || !this.paymentGateway.isConfigured()) {
      return;
    }

    const plan = await this.planRepository.findById(planId);
    if (!plan || plan.stripePriceId) {
      return;
    }

    const result = await this.paymentGateway.createPlanPrice({
      name: String(data.name ?? plan.name),
      amount: priceAmount,
      currency: String(data.currency ?? plan.currency ?? 'USD'),
      interval: (data.billingInterval as BillingInterval) ?? plan.billingInterval,
      orgId: plan.orgId,
      planId: plan.id.toString(),
      productId: plan.stripeProductId ?? undefined,
      idempotencyKey: `plan_price_${plan.id.toString()}_${priceAmount}`,
    });

    plan.updatePricing(priceAmount, result.priceId, correlationId, result.productId);
    await this.planRepository.save(plan);
    this.logger.log(
      `Synced plan ${planId} to Stripe product ${result.productId} / price ${result.priceId}`,
    );
  }

  private async handleOrgCustomerProvisioning(
    data: Record<string, unknown>,
  ): Promise<void> {
    const orgId = String(data.orgId ?? data.organizationId ?? '');
    if (!orgId) return;

    const account = await ensureOrgBillingAccount(
      orgId,
      this.orgBillingRepository,
      this.tokenBalanceRepository,
    );

    if (account.stripeCustomerId || !this.paymentGateway.isConfigured()) {
      return;
    }

    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      select: { id: true, name: true, publicContactEmail: true, ownerId: true },
    });
    if (!org) return;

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
    await this.orgBillingRepository.save(account);
    this.logger.log(`Provisioned Stripe customer ${customerId} for org ${orgId}`);
  }

  private async handleParentCustomerProvisioning(
    data: Record<string, unknown>,
  ): Promise<void> {
    const userId = String(data.userId ?? '');
    if (!userId || !this.paymentGateway.isConfigured()) return;

    const parentProfile = await this.prisma.parentProfile.findUnique({
      where: { userId },
    });
    if (!parentProfile || parentProfile.stripeCustomerId) {
      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, firstName: true, lastName: true },
    });
    if (!user) return;

    const fullName =
      [user.firstName, user.lastName].filter(Boolean).join(' ').trim() ||
      user.email;

    const customerId = await this.paymentGateway.createCustomer({
      email: user.email,
      name: fullName,
      userId,
      entityType: 'parent',
      metadata: { parentProfileId: parentProfile.id },
      idempotencyKey: `cust_parent_${userId}`,
    });

    await this.prisma.parentProfile.update({
      where: { id: parentProfile.id },
      data: { stripeCustomerId: customerId },
    });
    this.logger.log(`Provisioned Stripe customer ${customerId} for parent user ${userId}`);
  }
}
