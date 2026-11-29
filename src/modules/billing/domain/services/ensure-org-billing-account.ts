import { OrgBillingAccount } from '../model';
import {
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
} from '../repository';
import { BillingModel, OrgPlanTier } from '../value-objects';

export async function ensureOrgBillingAccount(
  orgId: string,
  accountRepository: IOrgBillingAccountRepository,
  tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
): Promise<OrgBillingAccount> {
  const existing = await accountRepository.findByOrgId(orgId);
  if (existing) {
    return existing;
  }

  const created = OrgBillingAccount.create({
    orgId,
    billingModel: BillingModel.saas,
    planTier: OrgPlanTier.free,
  });

  try {
    await accountRepository.save(created);
  } catch (error) {
    const raced = await accountRepository.findByOrgId(orgId);
    if (raced) {
      return raced;
    }
    throw error;
  }

  if (tokenBalanceRepository) {
    await tokenBalanceRepository.findOrInitByOrg(orgId, created.planTier);
  }

  return created;
}
