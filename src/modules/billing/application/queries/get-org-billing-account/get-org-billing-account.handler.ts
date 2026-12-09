import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetOrgBillingAccountQuery } from './get-org-billing-account.query';
import { OrgBillingAccountDto } from '../dto/org-billing-account.dto';
import {
  EnrollmentAcquisitionSource,
  ensureOrgBillingAccount,
  IOrgAiTokenBalanceRepository,
  IOrgBillingAccountRepository,
  resolvePlatformFeeBps,
} from '../../../domain';

@QueryHandler(GetOrgBillingAccountQuery)
export class GetOrgBillingAccountHandler
  implements IQueryHandler<GetOrgBillingAccountQuery, OrgBillingAccountDto>
{
  constructor(
    private readonly accountRepository: IOrgBillingAccountRepository,
    @Optional()
    private readonly tokenBalanceRepository?: IOrgAiTokenBalanceRepository,
  ) {}

  async execute(query: GetOrgBillingAccountQuery): Promise<OrgBillingAccountDto> {
    const account = await ensureOrgBillingAccount(
      query.orgId,
      this.accountRepository,
      this.tokenBalanceRepository,
    );

    const feeOverrides = {
      customMarketplaceFeeBps: account.customMarketplaceFeeBps,
      customDirectInviteFeeBps: account.customDirectInviteFeeBps,
    };

    const marketplaceFeePercent =
      resolvePlatformFeeBps(
        account.planTier,
        EnrollmentAcquisitionSource.marketplace,
        feeOverrides,
      ) / 100;
    const directInviteFeePercent =
      resolvePlatformFeeBps(
        account.planTier,
        EnrollmentAcquisitionSource.direct_invite,
        feeOverrides,
      ) / 100;

    return new OrgBillingAccountDto(
      account.id.toString(),
      account.orgId,
      account.billingModel,
      account.stripeAccountId,
      account.paypalMerchantId,
      account.paymentProvider,
      account.stripeCustomerId,
      account.seatCount,
      account.freeTierActive,
      account.planTier,
      account.currentPeriodEnd,
      account.status,
      account.createdAt,
      account.updatedAt,
      {
        stripePlatformSubscriptionId: account.stripePlatformSubscriptionId,
        cancelAtPeriodEnd: account.cancelAtPeriodEnd,
        defaultCurrency: account.defaultCurrency,
        connectChargesEnabled: account.connectChargesEnabled,
        connectPayoutsEnabled: account.connectPayoutsEnabled,
        connectDetailsSubmitted: account.connectDetailsSubmitted,
        connectRequirementsDue: account.connectRequirementsDue,
        marketplaceFeePercent,
        directInviteFeePercent,
      },
    );
  }
}
