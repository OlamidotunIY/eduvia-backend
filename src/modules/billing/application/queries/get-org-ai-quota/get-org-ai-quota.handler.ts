import { OrgPlanEntitlementsDto } from '@modules/shared';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  AI_TOKEN_TOP_UP_PACKS,
  getOrgPlanEntitlements,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  OrgAiTokenTransactionRecord,
  OrgBillingAccountNotFoundError,
  OrgPlanTier,
} from '../../../domain';
import { GetOrgAiQuotaQuery } from './get-org-ai-quota.query';

export interface OrgAiQuotaSummaryDto {
  orgId: string;
  planTier: OrgPlanTier;
  entitlements: OrgPlanEntitlementsDto;
  billingPeriodMonth: string;
  monthlyLimit: number;
  monthlyUsed: number;
  purchasedBalance: number;
  tokensRemaining: number;
  availableTopUpPacks: Array<{
    id: string;
    label: string;
    tokens: number;
    priceUsdCents: number;
  }>;
  recentTransactions: OrgAiTokenTransactionRecord[];
}

@QueryHandler(GetOrgAiQuotaQuery)
export class GetOrgAiQuotaHandler
  implements IQueryHandler<GetOrgAiQuotaQuery, OrgAiQuotaSummaryDto>
{
  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    private readonly tokenBalanceRepository: IOrgAiTokenBalanceRepository,
  ) {}

  public async execute(
    query: GetOrgAiQuotaQuery,
  ): Promise<OrgAiQuotaSummaryDto> {
    const account = await this.accountRepository.findByOrgId(query.orgId);
    if (!account) {
      throw new OrgBillingAccountNotFoundError(query.orgId);
    }

    const entitlements = getOrgPlanEntitlements(account.planTier);
    const [snapshot, transactions] = await Promise.all([
      this.tokenBalanceRepository.findOrInitByOrg(
        query.orgId,
        account.planTier,
      ),
      this.tokenBalanceRepository.findTransactionsByOrg(query.orgId, 20),
    ]);

    return {
      orgId: account.orgId,
      planTier: account.planTier,
      entitlements,
      billingPeriodMonth: snapshot.billingPeriodMonth,
      monthlyLimit: snapshot.monthlyLimit,
      monthlyUsed: snapshot.monthlyUsed,
      purchasedBalance: snapshot.purchasedBalance,
      tokensRemaining: snapshot.tokensRemaining,
      availableTopUpPacks: Object.values(AI_TOKEN_TOP_UP_PACKS),
      recentTransactions: transactions,
    };
  }
}
