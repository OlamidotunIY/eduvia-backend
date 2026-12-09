import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SetupOrgBillingCommand } from './setup-org-billing.command';
import {
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  OrgBillingAccount,
} from '../../../domain';
import { BillingQueryAdapter } from '../../../infrastructure/services';

@CommandHandler(SetupOrgBillingCommand)
export class SetupOrgBillingHandler
  implements ICommandHandler<SetupOrgBillingCommand, string>
{
  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    @Optional()
    private readonly tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
    @Optional()
    private readonly billingQueryAdapter?: BillingQueryAdapter,
  ) {}

  async execute(command: SetupOrgBillingCommand): Promise<string> {
    const existing = await this.accountRepository.findByOrgId(command.orgId);
    if (existing) {
      return existing.id.toString();
    }

    const account = OrgBillingAccount.create({
      orgId: command.orgId,
      billingModel: command.billingModel,
      planTier: command.planTier,
    });

    await this.accountRepository.save(account);
    await this.tokenBalanceRepository?.findOrInitByOrg(
      command.orgId,
      account.planTier,
    );
    await this.billingQueryAdapter?.invalidateOrgBillingCache(command.orgId);
    return account.id.toString();
  }
}
