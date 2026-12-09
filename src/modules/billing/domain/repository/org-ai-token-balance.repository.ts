import { OrgPlanTier } from '../value-objects';

export interface OrgAiTokenBalanceSnapshot {
  orgId: string;
  billingPeriodMonth: string;
  monthlyLimit: number;
  monthlyUsed: number;
  purchasedBalance: number;
  tokensRemaining: number;
}

export interface OrgAiTokenTransactionRecord {
  id: string;
  orgId: string;
  type: string;
  delta: number;
  balanceAfter: number;
  correlationId: string | null;
  metadata: Record<string, any> | null;
  createdAt: Date;
}

export abstract class IOrgAiTokenBalanceRepository {
  public abstract findOrInitByOrg(
    orgId: string,
    planTier: OrgPlanTier,
  ): Promise<OrgAiTokenBalanceSnapshot>;

  public abstract syncPlanLimit(
    orgId: string,
    planTier: OrgPlanTier,
  ): Promise<OrgAiTokenBalanceSnapshot>;

  public abstract addPurchasedTokens(
    orgId: string,
    planTier: OrgPlanTier,
    tokens: number,
    metadata?: Record<string, any>,
  ): Promise<OrgAiTokenBalanceSnapshot>;

  public abstract consumeTokens(
    orgId: string,
    planTier: OrgPlanTier,
    tokens: number,
    correlationId?: string,
    metadata?: Record<string, any>,
  ): Promise<OrgAiTokenBalanceSnapshot>;

  public abstract findTransactionsByOrg(
    orgId: string,
    limit?: number,
  ): Promise<OrgAiTokenTransactionRecord[]>;
}
