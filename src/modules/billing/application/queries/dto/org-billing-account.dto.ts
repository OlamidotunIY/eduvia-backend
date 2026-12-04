import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrgBillingAccountDto {
  @ApiProperty()
  readonly id: string;

  @ApiProperty()
  readonly orgId: string;

  @ApiProperty({ enum: ['marketplace', 'saas'] })
  readonly billingModel: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly stripeAccountId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly paypalMerchantId: string | null;

  @ApiPropertyOptional({ enum: ['stripe', 'paypal'], nullable: true })
  readonly paymentProvider: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly stripeCustomerId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly stripePlatformSubscriptionId: string | null;

  @ApiProperty()
  readonly seatCount: number;

  @ApiProperty()
  readonly freeTierActive: boolean;

  @ApiProperty({ enum: ['free', 'starter', 'professional', 'enterprise'] })
  readonly planTier: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  readonly currentPeriodEnd: Date | null;

  @ApiProperty()
  readonly cancelAtPeriodEnd: boolean;

  @ApiProperty()
  readonly defaultCurrency: string;

  @ApiProperty()
  readonly connectChargesEnabled: boolean;

  @ApiProperty()
  readonly connectPayoutsEnabled: boolean;

  @ApiProperty()
  readonly connectDetailsSubmitted: boolean;

  @ApiPropertyOptional({ type: Object, nullable: true })
  readonly connectRequirementsDue: unknown | null;

  @ApiProperty()
  readonly marketplaceFeePercent: number;

  @ApiProperty()
  readonly directInviteFeePercent: number;

  @ApiProperty({ enum: ['active', 'suspended', 'past_due', 'cancelled'] })
  readonly status: string;

  @ApiProperty({ type: String, format: 'date-time' })
  readonly createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  readonly updatedAt: Date;

  constructor(
    id: string,
    orgId: string,
    billingModel: string,
    stripeAccountId: string | null,
    paypalMerchantId: string | null,
    paymentProvider: string | null,
    stripeCustomerId: string | null,
    seatCount: number,
    freeTierActive: boolean,
    planTier: string,
    currentPeriodEnd: Date | null,
    status: string,
    createdAt: Date,
    updatedAt: Date,
    extras?: {
      stripePlatformSubscriptionId?: string | null;
      cancelAtPeriodEnd?: boolean;
      defaultCurrency?: string;
      connectChargesEnabled?: boolean;
      connectPayoutsEnabled?: boolean;
      connectDetailsSubmitted?: boolean;
      connectRequirementsDue?: unknown | null;
      marketplaceFeePercent?: number;
      directInviteFeePercent?: number;
    },
  ) {
    this.id = id;
    this.orgId = orgId;
    this.billingModel = billingModel;
    this.stripeAccountId = stripeAccountId;
    this.paypalMerchantId = paypalMerchantId;
    this.paymentProvider = paymentProvider;
    this.stripeCustomerId = stripeCustomerId;
    this.stripePlatformSubscriptionId =
      extras?.stripePlatformSubscriptionId ?? null;
    this.seatCount = seatCount;
    this.freeTierActive = freeTierActive;
    this.planTier = planTier;
    this.currentPeriodEnd = currentPeriodEnd;
    this.cancelAtPeriodEnd = extras?.cancelAtPeriodEnd ?? false;
    this.defaultCurrency = extras?.defaultCurrency ?? 'USD';
    this.connectChargesEnabled = extras?.connectChargesEnabled ?? false;
    this.connectPayoutsEnabled = extras?.connectPayoutsEnabled ?? false;
    this.connectDetailsSubmitted = extras?.connectDetailsSubmitted ?? false;
    this.connectRequirementsDue = extras?.connectRequirementsDue ?? null;
    this.marketplaceFeePercent = extras?.marketplaceFeePercent ?? 30;
    this.directInviteFeePercent = extras?.directInviteFeePercent ?? 10;
    this.status = status;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
