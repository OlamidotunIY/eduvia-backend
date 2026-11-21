import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpgradeOrgTierCommand } from './upgrade-org-tier.command';
import {
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  OrgBillingAccountNotFoundError,
} from '../../../domain';
import { BillingQueryAdapter } from '../../../infrastructure/services';

@CommandHandler(UpgradeOrgTierCommand)
export class UpgradeOrgTierHandler
  implements ICommandHandler<UpgradeOrgTierCommand, void>
{
  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    @Optional()
    private readonly tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
    @Optional()
    private readonly billingQueryAdapter?: BillingQueryAdapter,
  ) {}

  async execute(command: UpgradeOrgTierCommand): Promise<void> {
    const account = await this.accountRepository.findByOrgId(command.orgId);
    if (!account) {
      throw new OrgBillingAccountNotFoundError(command.orgId);
    }

    account.upgradeTier(command.newTier);
    await this.accountRepository.save(account);
    await this.tokenBalanceRepository?.syncPlanLimit(
      command.orgId,
      command.newTier,
    );
    await this.billingQueryAdapter?.invalidateOrgBillingCache(command.orgId);
  }
}
