import {
  BillingModel,
  ensureOrgBillingAccount,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  IParentSubscriptionRepository,
  OrgAiTokenBalanceSnapshot,
  OrgBillingAccount,
  OrgPlanTier,
} from '../domain';
import { GetOrgAiQuotaHandler } from '../application/queries/get-org-ai-quota/get-org-ai-quota.handler';
import { GetOrgAiQuotaQuery } from '../application/queries/get-org-ai-quota/get-org-ai-quota.query';
import { BillingQueryAdapter } from '../infrastructure/services/billing-query.adapter';

describe('Org billing auto-provisioning', () => {
  const orgId = '018f9210-9c24-7123-8345-abcdef123456';

  const makeSnapshot = (
    overrides?: Partial<OrgAiTokenBalanceSnapshot>,
  ): OrgAiTokenBalanceSnapshot => ({
    orgId,
    billingPeriodMonth: '2026-11',
    monthlyLimit: 10000,
    monthlyUsed: 250,
    purchasedBalance: 0,
    tokensRemaining: 9750,
    ...overrides,
  });

  const makeAccountRepo = (
    initial: OrgBillingAccount | null = null,
  ): jest.Mocked<IOrgBillingAccountRepository> => {
    let stored = initial;
    return {
      findById: jest.fn(),
      findByOrgId: jest.fn(async () => stored),
      findByStripeCustomerId: jest.fn(),
      save: jest.fn(async (account: OrgBillingAccount) => {
        stored = account;
      }),
    } as unknown as jest.Mocked<IOrgBillingAccountRepository>;
  };

  const makeTokenRepo = (
    snapshot = makeSnapshot(),
  ): jest.Mocked<IOrgAiTokenBalanceRepository> =>
    ({
      findOrInitByOrg: jest.fn(async () => snapshot),
      syncPlanLimit: jest.fn(async () => snapshot),
      addPurchasedTokens: jest.fn(async () => snapshot),
      consumeTokens: jest.fn(async () => snapshot),
      findTransactionsByOrg: jest.fn(async () => []),
    }) as unknown as jest.Mocked<IOrgAiTokenBalanceRepository>;

  it('creates and persists a Free SaaS billing account and token balance when missing', async () => {
    const accountRepo = makeAccountRepo(null);
    const tokenRepo = makeTokenRepo();

    const account = await ensureOrgBillingAccount(
      orgId,
      accountRepo,
      tokenRepo,
    );

    expect(accountRepo.save).toHaveBeenCalledTimes(1);
    expect(account.orgId).toBe(orgId);
    expect(account.billingModel).toBe(BillingModel.saas);
    expect(account.planTier).toBe(OrgPlanTier.free);
    expect(tokenRepo.findOrInitByOrg).toHaveBeenCalledWith(
      orgId,
      OrgPlanTier.free,
    );
  });

  it('returns existing billing account without re-saving', async () => {
    const existing = OrgBillingAccount.create({
      orgId,
      billingModel: BillingModel.saas,
      planTier: OrgPlanTier.starter,
    });
    const accountRepo = makeAccountRepo(existing);
    const tokenRepo = makeTokenRepo();

    const account = await ensureOrgBillingAccount(
      orgId,
      accountRepo,
      tokenRepo,
    );

    expect(account).toBe(existing);
    expect(accountRepo.save).not.toHaveBeenCalled();
    expect(tokenRepo.findOrInitByOrg).not.toHaveBeenCalled();
  });

  it('auto-provisions in GetOrgAiQuotaHandler when org has no billing account yet', async () => {
    const accountRepo = makeAccountRepo(null);
    const snapshot = makeSnapshot({ monthlyUsed: 0, tokensRemaining: 10000 });
    const tokenRepo = makeTokenRepo(snapshot);
    const handler = new GetOrgAiQuotaHandler(accountRepo, tokenRepo);

    const result = await handler.execute(new GetOrgAiQuotaQuery(orgId));

    expect(accountRepo.save).toHaveBeenCalledTimes(1);
    expect(result.orgId).toBe(orgId);
    expect(result.planTier).toBe(OrgPlanTier.free);
    expect(result.tokensRemaining).toBe(10000);
  });

  it('auto-provisions in BillingQueryAdapter.getOrgBillingStatus when org has no billing account yet', async () => {
    const accountRepo = makeAccountRepo(null);
    const subscriptionRepo = {} as IParentSubscriptionRepository;
    const tokenRepo = makeTokenRepo(makeSnapshot({ monthlyUsed: 120, tokensRemaining: 9880 }));
    const adapter = new BillingQueryAdapter(
      accountRepo,
      subscriptionRepo,
      tokenRepo,
    );

    const status = await adapter.getOrgBillingStatus(orgId);

    expect(accountRepo.save).toHaveBeenCalledTimes(1);
    expect(status?.planTier).toBe(OrgPlanTier.free);
    expect(status?.billingModel).toBe(BillingModel.saas);
    expect(status?.monthlyAiTokensUsed).toBe(120);
    expect(status?.aiTokensRemaining).toBe(9880);
  });
});
