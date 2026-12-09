import { Logger } from '@nestjs/common';
import {
  BillingAccountStatus,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  IParentSubscriptionRepository,
  OrgPlanTier,
} from '../../billing/domain';
import { BillingQueryAdapter } from '../../billing/infrastructure/services/billing-query.adapter';

describe('Phase 10 — AI Token Budget Threshold & Exhaustion Alarms', () => {
  const makeAdapter = (consumeResult: {
    monthlyUsed: number;
    monthlyLimit: number;
    purchasedBalance: number;
    tokensRemaining: number;
  }) => {
    const accountRepo: IOrgBillingAccountRepository = {
      findByOrgId: jest.fn().mockResolvedValue({
        id: 'acc-1',
        orgId: 'org-1',
        planTier: OrgPlanTier.starter,
        status: BillingAccountStatus.active,
      }),
    } as unknown as IOrgBillingAccountRepository;

    const subRepo: IParentSubscriptionRepository = {
      findByStudentId: jest.fn().mockResolvedValue([]),
    } as unknown as IParentSubscriptionRepository;

    const tokenRepo: IOrgAiTokenBalanceRepository = {
      getOrCreateBalance: jest.fn(),
      consumeTokens: jest.fn().mockResolvedValue(consumeResult),
      creditPurchasedTokens: jest.fn(),
    } as unknown as IOrgAiTokenBalanceRepository;

    return new BillingQueryAdapter(accountRepo, subRepo, tokenRepo);
  };

  it('emits structured ai_token_budget_warning when monthly usage crosses 80%', async () => {
    const adapter = makeAdapter({
      monthlyUsed: 85_000,
      monthlyLimit: 100_000,
      purchasedBalance: 0,
      tokensRemaining: 15_000,
    });
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    const res = await adapter.consumeAiTokens('org-1', 5_000, 'corr-80');

    expect(res.tokensRemaining).toBe(15_000);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"ai_token_budget_warning"'),
    );
    warnSpy.mockRestore();
  });

  it('emits structured ai_token_budget_exhausted when tokensRemaining reaches 0', async () => {
    const adapter = makeAdapter({
      monthlyUsed: 100_000,
      monthlyLimit: 100_000,
      purchasedBalance: 0,
      tokensRemaining: 0,
    });
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    const res = await adapter.consumeAiTokens('org-1', 10_000, 'corr-100');

    expect(res.tokensRemaining).toBe(0);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"ai_token_budget_exhausted"'),
    );
    warnSpy.mockRestore();
  });
});
