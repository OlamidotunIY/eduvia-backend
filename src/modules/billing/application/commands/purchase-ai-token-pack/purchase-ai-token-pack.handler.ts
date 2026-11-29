import { BadRequestException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  AI_TOKEN_TOP_UP_PACKS,
  ensureOrgBillingAccount,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  OrgAiTokenBalanceSnapshot,
} from '../../../domain';
import { BillingQueryAdapter } from '../../../infrastructure/services';
import { PurchaseAiTokenPackCommand } from './purchase-ai-token-pack.command';

@CommandHandler(PurchaseAiTokenPackCommand)
export class PurchaseAiTokenPackHandler
  implements
    ICommandHandler<PurchaseAiTokenPackCommand, OrgAiTokenBalanceSnapshot>
{
  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    private readonly tokenBalanceRepository: IOrgAiTokenBalanceRepository,
    @Optional()
    private readonly billingQueryAdapter?: BillingQueryAdapter,
  ) {}

  public async execute(
    command: PurchaseAiTokenPackCommand,
  ): Promise<OrgAiTokenBalanceSnapshot> {
    await ensureOrgBillingAccount(
      command.orgId,
      this.accountRepository,
      this.tokenBalanceRepository,
    );

    let tokens = 0;
    let packMeta: Record<string, any> = {};

    if (command.packId) {
      const pack = AI_TOKEN_TOP_UP_PACKS[command.packId];
      if (!pack) {
        throw new BadRequestException(
          `Unknown AI token pack '${command.packId}'. Valid packs: ${Object.keys(AI_TOKEN_TOP_UP_PACKS).join(', ')}.`,
        );
      }
      tokens = pack.tokens;
      packMeta = {
        packId: pack.id,
        priceUsdCents: pack.priceUsdCents,
        paymentReference: command.paymentReference ?? null,
      };
    } else if (command.customTokens && command.customTokens > 0) {
      tokens = Math.floor(command.customTokens);
      packMeta = {
        packId: 'custom',
        paymentReference: command.paymentReference ?? null,
      };
    } else {
      throw new BadRequestException(
        'Either packId or positive customTokens must be provided.',
      );
    }

    const updated = await this.tokenBalanceRepository.addPurchasedTokens(
      command.orgId,
      account.planTier,
      tokens,
      packMeta,
    );
    await this.billingQueryAdapter?.invalidateOrgBillingCache(command.orgId);
    return updated;
  }
}
