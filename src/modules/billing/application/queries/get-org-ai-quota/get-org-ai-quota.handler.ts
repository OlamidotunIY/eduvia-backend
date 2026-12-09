import { OrgPlanEntitlementsDto, PrismaService } from '@modules/shared';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  ensureOrgBillingAccount,
  getOrgPlanEntitlements,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  OrgAiTokenTransactionRecord,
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
    private readonly prisma: PrismaService,
  ) {}

  public async execute(
    query: GetOrgAiQuotaQuery,
  ): Promise<OrgAiQuotaSummaryDto> {
    const account = await ensureOrgBillingAccount(
      query.orgId,
      this.accountRepository,
      this.tokenBalanceRepository,
    );
    const planTier = account.planTier;
    const entitlements = getOrgPlanEntitlements(planTier);
    const [snapshot, transactions, packs] = await Promise.all([
      this.tokenBalanceRepository.findOrInitByOrg(query.orgId, planTier),
      this.tokenBalanceRepository.findTransactionsByOrg(query.orgId, 20),
      this.prisma.aiTokenPack.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { tokens: 'asc' }],
      }),
    ]);

    return {
      orgId: account?.orgId ?? query.orgId,
      planTier,
      entitlements,
      billingPeriodMonth: snapshot.billingPeriodMonth,
      monthlyLimit: snapshot.monthlyLimit,
      monthlyUsed: snapshot.monthlyUsed,
      purchasedBalance: snapshot.purchasedBalance,
      tokensRemaining: snapshot.tokensRemaining,
      availableTopUpPacks: packs.map((pack) => ({
        id: pack.id,
        label: pack.label,
        tokens: pack.tokens,
        priceUsdCents: pack.priceUsdCents,
      })),
      recentTransactions: transactions,
    };
  }
}
