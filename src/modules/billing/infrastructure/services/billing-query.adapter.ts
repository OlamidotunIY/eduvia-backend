import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  ConsumeAiTokensResultDto,
  IBillingQueryPort,
  RedisService,
  SharedOrgBillingStatusDto,
  SharedParentSubscriptionDto,
} from '@modules/shared';
import {
  BillingAccountStatus,
  ensureOrgBillingAccount,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  IParentSubscriptionRepository,
  resolveEffectiveEntitlements,
} from '../../domain';

@Injectable()
export class BillingQueryAdapter implements IBillingQueryPort {
  private readonly logger = new Logger(BillingQueryAdapter.name);
  private readonly cacheTtlSeconds = 20;

  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    private readonly subscriptionRepository: IParentSubscriptionRepository,
    @Optional()
    private readonly tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
    @Optional()
    private readonly redisService?: RedisService,
  ) {}

  private cacheKey(orgId: string): string {
    return `eduvia:billing:status:${orgId}`;
  }

  public async invalidateOrgBillingCache(orgId: string): Promise<void> {
    const client = this.redisService?.getClient();
    if (!client || client.status !== 'ready') {
      return;
    }
    try {
      await client.del(this.cacheKey(orgId));
    } catch (error) {
      this.logger.warn(
        `Failed to invalidate billing cache for ${orgId}: ${(error as Error).message}`,
      );
    }
  }

  public async getOrgBillingStatus(
    orgId: string,
  ): Promise<SharedOrgBillingStatusDto | null> {
    const client = this.redisService?.getClient();
    if (client && client.status === 'ready') {
      try {
        const cached = await client.get(this.cacheKey(orgId));
        if (cached) {
          return JSON.parse(cached) as SharedOrgBillingStatusDto;
        }
      } catch (error) {
        this.logger.warn(
          `Billing Redis cache read failed: ${(error as Error).message}`,
        );
      }
    }

    const account = await ensureOrgBillingAccount(
      orgId,
      this.accountRepository,
      this.tokenBalanceRepository,
    );

    const entitlements = resolveEffectiveEntitlements(
      account.planTier,
      account.customEntitlementsOverride,
      {
        customMarketplaceFeeBps: account.customMarketplaceFeeBps,
        customDirectInviteFeeBps: account.customDirectInviteFeeBps,
      },
    );
    const balance = this.tokenBalanceRepository
      ? await this.tokenBalanceRepository.findOrInitByOrg(
          orgId,
          account.planTier,
        )
      : {
          monthlyLimit: entitlements.monthlyAiTokenLimit,
          monthlyUsed: 0,
          purchasedBalance: 0,
          tokensRemaining: entitlements.monthlyAiTokenLimit,
        };

    const effectiveMonthlyLimit =
      balance.monthlyLimit > 0
        ? balance.monthlyLimit
        : entitlements.monthlyAiTokenLimit;
    const effectiveTokensRemaining =
      balance.monthlyLimit === 0 && entitlements.monthlyAiTokenLimit > 0
        ? Math.max(0, effectiveMonthlyLimit - balance.monthlyUsed) +
          balance.purchasedBalance
        : balance.tokensRemaining;

    const isActive = account.status === BillingAccountStatus.active;
    const canAccessAiFeatures =
      isActive &&
      (entitlements.aiFeaturesEnabled || balance.purchasedBalance > 0) &&
      effectiveTokensRemaining > 0;

    const statusDto: SharedOrgBillingStatusDto = {
      orgId: account.orgId,
      billingModel: account.billingModel,
      planTier: account.planTier,
      status: account.status,
      canAccessAiFeatures,
      isSuspended: account.status === BillingAccountStatus.suspended,
      seatCount: account.seatCount,
      monthlyAiTokenLimit: effectiveMonthlyLimit,
      monthlyAiTokensUsed: balance.monthlyUsed,
      purchasedAiTokensBalance: balance.purchasedBalance,
      aiTokensRemaining: effectiveTokensRemaining,
      maxAiModelTier: entitlements.maxAiModelTier,
      entitlements,
    };

    if (client && client.status === 'ready') {
      try {
        await client.set(
          this.cacheKey(orgId),
          JSON.stringify(statusDto),
          'EX',
          this.cacheTtlSeconds,
        );
      } catch {
        // Ignore non-fatal cache write errors
      }
    }

    return statusDto;
  }

  public async consumeAiTokens(
    orgId: string,
    tokens: number,
    correlationId?: string,
    metadata?: Record<string, any>,
  ): Promise<ConsumeAiTokensResultDto> {
    const account = await ensureOrgBillingAccount(
      orgId,
      this.accountRepository,
      this.tokenBalanceRepository,
    );
    const planTier = account.planTier;
    const safeTokens = Math.max(0, Math.floor(tokens));

    if (!this.tokenBalanceRepository) {
      return {
        orgId,
        tokensConsumed: safeTokens,
        monthlyTokensUsed: safeTokens,
        monthlyTokenLimit: getOrgPlanEntitlements(planTier).monthlyAiTokenLimit,
        purchasedTokensBalance: 0,
        tokensRemaining: 0,
      };
    }

    const updated = await this.tokenBalanceRepository.consumeTokens(
      orgId,
      planTier,
      safeTokens,
      correlationId,
      metadata,
    );
    await this.invalidateOrgBillingCache(orgId);

    const monthlyTokensUsed =
      updated.monthlyLimit > 0 ? updated.monthlyUsed : 0;
    if (updated.tokensRemaining <= 0) {
      this.logger.warn(
        JSON.stringify({
          event: 'ai_token_budget_exhausted',
          orgId,
          planTier,
          monthlyTokensUsed,
          monthlyTokenLimit: updated.monthlyLimit,
          purchasedTokensBalance: updated.purchasedBalance,
          tokensRemaining: updated.tokensRemaining,
          correlationId: correlationId ?? null,
        }),
      );
    } else if (
      updated.monthlyLimit > 0 &&
      monthlyTokensUsed / updated.monthlyLimit >= 0.8
    ) {
      this.logger.warn(
        JSON.stringify({
          event: 'ai_token_budget_warning',
          orgId,
          planTier,
          usageRatio: Number(
            (monthlyTokensUsed / updated.monthlyLimit).toFixed(4),
          ),
          monthlyTokensUsed,
          monthlyTokenLimit: updated.monthlyLimit,
          purchasedTokensBalance: updated.purchasedBalance,
          tokensRemaining: updated.tokensRemaining,
          correlationId: correlationId ?? null,
        }),
      );
    }

    return {
      orgId,
      tokensConsumed: safeTokens,
      monthlyTokensUsed,
      monthlyTokenLimit: updated.monthlyLimit,
      purchasedTokensBalance: updated.purchasedBalance,
      tokensRemaining: updated.tokensRemaining,
    };
  }

  public async isStudentSubscribedToSubject(
    studentId: string,
    subjectId: string,
    orgId: string,
  ): Promise<boolean> {
    const subscriptions =
      await this.subscriptionRepository.findByStudentId(studentId);
    return subscriptions.some(
      (s) =>
        s.orgId === orgId &&
        s.subjectId === subjectId &&
        s.status === 'active' &&
        s.currentPeriodEnd > new Date(),
    );
  }

  public async getActiveSubscription(
    parentId: string,
    studentId: string,
    subjectId: string,
    orgId: string,
  ): Promise<SharedParentSubscriptionDto | null> {
    const subscription =
      await this.subscriptionRepository.findActiveSubscription(
        parentId,
        studentId,
        subjectId,
        orgId,
      );

    if (!subscription || subscription.currentPeriodEnd <= new Date()) {
      return null;
    }

    return {
      id: subscription.id.toString(),
      orgId: subscription.orgId,
      planId: subscription.planId.toString(),
      parentId: subscription.parentId,
      studentId: subscription.studentId,
      subjectId: subscription.subjectId,
      status: subscription.status,
      currentPeriodEnd: subscription.currentPeriodEnd,
      isActive: true,
    };
  }
}
