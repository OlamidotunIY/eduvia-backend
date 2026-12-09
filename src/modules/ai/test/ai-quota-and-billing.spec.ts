import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AiQuotaGuard } from '@modules/shared';
import {
  BillingAccountStatus,
  BillingModel,
  OrgBillingAccount,
  OrgPlanTier,
  getOrgPlanEntitlements,
} from '../../billing/domain';
import { BillingQueryAdapter } from '../../billing/infrastructure/services/billing-query.adapter';

describe('Subscription Entitlements, Token Quota & AiQuotaGuard', () => {
  it('defines progressive plan entitlements and AI token limits by tier', () => {
    const free = getOrgPlanEntitlements(OrgPlanTier.free);
    const starter = getOrgPlanEntitlements(OrgPlanTier.starter);
    const pro = getOrgPlanEntitlements(OrgPlanTier.professional);
    const enterprise = getOrgPlanEntitlements(OrgPlanTier.enterprise);

    expect(free.aiFeaturesEnabled).toBe(false);
    expect(free.monthlyAiTokenLimit).toBe(0);
    expect(starter.monthlyAiTokenLimit).toBe(250_000);
    expect(starter.maxAiModelTier).toBe('medium');
    expect(pro.monthlyAiTokenLimit).toBeGreaterThan(starter.monthlyAiTokenLimit);
    expect(pro.maxAiModelTier).toBe('high');
    expect(enterprise.monthlyAiTokenLimit).toBeGreaterThan(
      pro.monthlyAiTokenLimit,
    );
  });

  it('computes AI quota status & blocks exhausted orgs via BillingQueryAdapter', async () => {
    const account = OrgBillingAccount.create({
      orgId: 'org-1',
      billingModel: BillingModel.saas,
      planTier: OrgPlanTier.starter,
    });
    const accountRepo: any = {
      findByOrgId: jest.fn().mockResolvedValue(account),
    };
    const tokenRepo: any = {
      findOrInitByOrg: jest.fn().mockResolvedValue({
        orgId: 'org-1',
        billingPeriodMonth: '2026-11',
        monthlyLimit: 250_000,
        monthlyUsed: 250_000,
        purchasedBalance: 0,
        tokensRemaining: 0,
      }),
      consumeTokens: jest.fn().mockResolvedValue({
        orgId: 'org-1',
        billingPeriodMonth: '2026-11',
        monthlyLimit: 250_000,
        monthlyUsed: 250_000,
        purchasedBalance: 0,
        tokensRemaining: 0,
      }),
    };

    const adapter = new BillingQueryAdapter(
      accountRepo,
      { findByStudentId: jest.fn(), findActiveSubscription: jest.fn() } as any,
      tokenRepo,
    );

    const exhaustedStatus = await adapter.getOrgBillingStatus('org-1');
    expect(exhaustedStatus?.canAccessAiFeatures).toBe(false);
    expect(exhaustedStatus?.aiTokensRemaining).toBe(0);

    // Purchasing top-up restores access even when monthly quota is full
    tokenRepo.findOrInitByOrg.mockResolvedValue({
      orgId: 'org-1',
      billingPeriodMonth: '2026-11',
      monthlyLimit: 250_000,
      monthlyUsed: 250_000,
      purchasedBalance: 50_000,
      tokensRemaining: 50_000,
    });
    const toppedUpStatus = await adapter.getOrgBillingStatus('org-1');
    expect(toppedUpStatus?.canAccessAiFeatures).toBe(true);
    expect(toppedUpStatus?.aiTokensRemaining).toBe(50_000);
    expect(toppedUpStatus?.status).toBe(BillingAccountStatus.active);
  });

  it('AiQuotaGuard blocks exhausted organizations unless @AllowWithoutAiQuota is set', async () => {
    const reflector = {
      getAllAndOverride: jest.fn(),
    } as unknown as Reflector;
    const moduleRef: any = { get: jest.fn() };
    const billingPort: any = {
      getOrgBillingStatus: jest.fn().mockResolvedValue({
        orgId: 'org-1',
        canAccessAiFeatures: true,
        isSuspended: false,
        planTier: 'starter',
        aiTokensRemaining: 0,
      }),
    };

    const guard = new AiQuotaGuard(reflector, moduleRef, billingPort);
    const ctx = {
      getType: () => 'http',
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ params: { organizationId: 'org-1' } }),
      }),
    } as unknown as ExecutionContext;

    (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(false);
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);

    (reflector.getAllAndOverride as jest.Mock).mockReturnValueOnce(true);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });
});
