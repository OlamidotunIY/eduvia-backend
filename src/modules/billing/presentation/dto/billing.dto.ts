import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BillingInterval,
  BillingModel,
  DiscountScope,
  DiscountType,
  EnrollmentAcquisitionSource,
  OrgPlanTier,
  PaymentProvider,
  TuitionClassFormat,
} from '../../domain';

export class SetupOrgBillingDto {
  @ApiProperty({ enum: BillingModel })
  billingModel!: BillingModel;

  @ApiPropertyOptional({ enum: OrgPlanTier })
  planTier?: OrgPlanTier;
}

export class ConnectStripeDto {
  @ApiPropertyOptional()
  stripeAccountId?: string;

  @ApiPropertyOptional()
  returnUrl?: string;

  @ApiPropertyOptional()
  refreshUrl?: string;
}

export class ConnectPayPalDto {
  @ApiProperty()
  merchantId!: string;
}

export class UpgradeOrgTierDto {
  @ApiProperty({ enum: OrgPlanTier })
  tier!: OrgPlanTier;
}

export class CreateSubscriptionPlanDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  subjectId?: string | null;

  @ApiPropertyOptional({ default: false })
  appliesToAllSubjects?: boolean;

  @ApiPropertyOptional({ type: [String] })
  subjectIds?: string[];

  @ApiProperty()
  name!: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty({ description: 'Base price in minor units (e.g. cents)' })
  priceAmount!: number;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ enum: BillingInterval })
  billingInterval!: BillingInterval;

  @ApiPropertyOptional({ default: 2 })
  lessonsPerWeek?: number;

  @ApiPropertyOptional()
  lessonsPerInterval?: number;

  @ApiPropertyOptional({ enum: ['group', 'one_on_one'], default: 'group' })
  defaultFormat?: TuitionClassFormat;

  @ApiPropertyOptional({ default: false })
  allowOneOnOneUpgrade?: boolean;

  @ApiPropertyOptional({ default: 0, description: '1-on-1 upgrade surcharge in minor units' })
  oneOnOneUpgradeAmount?: number;

  @ApiPropertyOptional({ default: true })
  allowExtraLessons?: boolean;

  @ApiPropertyOptional({ default: 3 })
  maxExtraLessonsPerWeek?: number;
}

export class UpdateSubscriptionPlanDto {
  @ApiPropertyOptional()
  name?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description?: string | null;

  @ApiPropertyOptional()
  priceAmount?: number;

  @ApiPropertyOptional()
  currency?: string;

  @ApiPropertyOptional({ enum: BillingInterval })
  billingInterval?: BillingInterval;

  @ApiPropertyOptional()
  lessonsPerWeek?: number;

  @ApiPropertyOptional()
  appliesToAllSubjects?: boolean;

  @ApiPropertyOptional({ type: [String] })
  subjectIds?: string[];

  @ApiPropertyOptional({ enum: ['group', 'one_on_one'] })
  defaultFormat?: TuitionClassFormat;

  @ApiPropertyOptional()
  allowOneOnOneUpgrade?: boolean;

  @ApiPropertyOptional()
  oneOnOneUpgradeAmount?: number;

  @ApiPropertyOptional()
  allowExtraLessons?: boolean;

  @ApiPropertyOptional()
  maxExtraLessonsPerWeek?: number;

  @ApiPropertyOptional()
  isActive?: boolean;
}

export class CreateSubscriptionPlanResponseDto {
  @ApiProperty()
  id!: string;
}

export class AddPlanDiscountDto {
  @ApiProperty({ enum: DiscountType })
  type!: DiscountType;

  @ApiProperty()
  amount!: number;

  @ApiPropertyOptional()
  currency?: string;

  @ApiProperty({ enum: DiscountScope })
  scope!: DiscountScope;

  @ApiPropertyOptional()
  parentId?: string;

  @ApiPropertyOptional()
  expiresAt?: Date;

  @ApiPropertyOptional()
  code?: string;
}

export class SubscribeParentDto {
  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiPropertyOptional()
  subjectId?: string;

  @ApiProperty({ enum: PaymentProvider })
  provider!: PaymentProvider;

  @ApiProperty()
  providerSubscriptionId!: string;

  @ApiPropertyOptional()
  discountCode?: string;

  @ApiPropertyOptional({ default: 30 })
  durationDays?: number;

  @ApiPropertyOptional({ default: 0 })
  extraLessonsPerWeek?: number;

  @ApiPropertyOptional({ enum: ['group', 'one_on_one'], default: 'group' })
  selectedFormat?: TuitionClassFormat;

  @ApiPropertyOptional({ enum: EnrollmentAcquisitionSource, default: 'marketplace' })
  acquisitionSource?: EnrollmentAcquisitionSource;
}

export class CancelSubscriptionDto {
  @ApiPropertyOptional()
  reason?: string;
}

export class PurchaseAiTokenPackDto {
  @ApiPropertyOptional()
  packId?: string;

  @ApiPropertyOptional()
  customTokens?: number;

  @ApiPropertyOptional()
  paymentReference?: string;
}

export class ConnectRequirementsDueDto {
  @ApiProperty({ type: [String] })
  currentlyDue!: string[];

  @ApiProperty({ type: [String] })
  eventuallyDue!: string[];

  @ApiProperty({ type: [String] })
  pastDue!: string[];

  @ApiPropertyOptional({ type: String, nullable: true })
  disabledReason!: string | null;
}

export class ConnectAccountStatusDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  stripeAccountId!: string | null;

  @ApiProperty()
  stripeConfigured!: boolean;

  @ApiProperty()
  chargesEnabled!: boolean;

  @ApiProperty()
  payoutsEnabled!: boolean;

  @ApiProperty()
  detailsSubmitted!: boolean;

  @ApiPropertyOptional({ type: () => ConnectRequirementsDueDto, nullable: true })
  requirementsDue!: ConnectRequirementsDueDto | null;

  @ApiProperty()
  marketplaceFeePercent!: number;

  @ApiProperty()
  directInviteFeePercent!: number;
}

export class ConnectAccountSessionResponseDto {
  @ApiProperty()
  clientSecret!: string;

  @ApiProperty()
  accountId!: string;
}

export class PlatformPlanCatalogItemDto {
  @ApiProperty({ enum: ['free', 'starter', 'professional', 'enterprise'] })
  planTier!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  tagline!: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  monthlyPriceUsd!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  yearlyPriceUsd!: number | null;

  @ApiProperty()
  yearlyDiscountPercent!: number;

  @ApiProperty()
  popular!: boolean;

  @ApiProperty()
  aiFeaturesEnabled!: boolean;

  @ApiProperty()
  aiOrchestrationEnabled!: boolean;

  @ApiProperty()
  aiAssistedTeachingEnabled!: boolean;

  @ApiProperty()
  aiLessonPlansEnabled!: boolean;

  @ApiProperty()
  advancedBoardEnabled!: boolean;

  @ApiProperty({ type: [String] })
  advancedBoardFeatures!: string[];

  @ApiProperty()
  monthlyAiTokenLimit!: number;

  @ApiProperty({ enum: ['low', 'medium', 'high'] })
  maxAiModelTier!: string;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxTeachers!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxEnrolledStudents!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxClassrooms!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxStudentsPerClassroom!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxSubjects!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  maxSupportedCountries!: number | null;

  @ApiProperty()
  analyticsEnabled!: boolean;

  @ApiProperty()
  customBrandingEnabled!: boolean;

  @ApiProperty()
  directParentInviteEnabled!: boolean;

  @ApiProperty()
  marketplaceFeePercent!: number;

  @ApiProperty()
  directInviteFeePercent!: number;

  @ApiProperty({ type: [String] })
  features!: string[];

  @ApiProperty({ type: [String] })
  featureKeys!: string[];

  @ApiPropertyOptional({ type: String, nullable: true })
  stripeProductId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  stripeMonthlyPriceId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  stripeYearlyPriceId?: string | null;
}

export class AiTokenTopUpPackDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  label!: string;

  @ApiProperty()
  tokens!: number;

  @ApiProperty()
  priceUsdCents!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  stripeProductId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  stripePriceId?: string | null;
}

export class PlatformPlanCatalogResponseDto {
  @ApiProperty({ type: () => [PlatformPlanCatalogItemDto] })
  tiers!: PlatformPlanCatalogItemDto[];

  @ApiProperty({ type: () => [AiTokenTopUpPackDto] })
  topUpPacks!: AiTokenTopUpPackDto[];
}

export class OrgPayoutRecordDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  stripeAccountId!: string;

  @ApiProperty()
  stripePayoutId!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  arrivalDate!: Date | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  failureCode!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  failureMessage!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class PaymentTransactionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  kind!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  acquisitionSource!: string | null;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  grossAmount!: number;

  @ApiProperty()
  platformFeeAmount!: number;

  @ApiPropertyOptional({ type: Number, nullable: true })
  stripeProcessingFee!: number | null;

  @ApiProperty()
  netAmount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  paidAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class CreatePlatformSubscriptionIntentDto {
  @ApiProperty({ enum: ['starter', 'professional'] })
  tier!: 'starter' | 'professional';

  @ApiProperty({ enum: ['monthly', 'yearly'], default: 'monthly' })
  billingCycle!: 'monthly' | 'yearly';

  @ApiPropertyOptional()
  paymentMethodId?: string;
}

export class PlatformSubscriptionIntentResponseDto {
  @ApiProperty()
  subscriptionId!: string;

  @ApiProperty()
  stripeSubscriptionId!: string;

  @ApiProperty()
  clientSecret!: string;

  @ApiProperty()
  amountDue!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ enum: ['starter', 'professional'] })
  tier!: string;

  @ApiProperty({ enum: ['monthly', 'yearly'] })
  billingCycle!: string;

  @ApiPropertyOptional()
  paymentStatus?: string;

  @ApiPropertyOptional()
  requiresAction?: boolean;

  @ApiPropertyOptional()
  activated?: boolean;
}

export class ChangePlatformSubscriptionPlanDto {
  @ApiProperty({ enum: ['starter', 'professional'] })
  tier!: 'starter' | 'professional';

  @ApiProperty({ enum: ['monthly', 'yearly'] })
  billingCycle!: 'monthly' | 'yearly';
}

export class PlatformSubscriptionActionResponseDto {
  @ApiProperty()
  stripeSubscriptionId!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  cancelAtPeriodEnd!: boolean;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  currentPeriodEnd!: Date | null;
}

export class CreateBillingPortalSessionDto {
  @ApiPropertyOptional()
  returnUrl?: string;
}

export class BillingPortalSessionResponseDto {
  @ApiProperty()
  url!: string;
}

export class CreateAiTokenCheckoutIntentDto {
  @ApiProperty()
  packId!: string;

  @ApiPropertyOptional()
  paymentMethodId?: string;
}

export class AiTokenCheckoutIntentResponseDto {
  @ApiProperty()
  paymentIntentId!: string;

  @ApiProperty()
  clientSecret!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  tokens!: number;

  @ApiProperty()
  packId!: string;

  @ApiPropertyOptional()
  paymentStatus?: string;

  @ApiPropertyOptional()
  requiresAction?: boolean;
}

export class BillingInvoiceDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  stripeInvoiceId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  invoiceNumber!: string | null;

  @ApiProperty()
  kind!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  total!: number;

  @ApiProperty()
  amountPaid!: number;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  hostedInvoiceUrl!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  invoicePdfUrl!: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  paidAt!: Date | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class IssueRefundDto {
  @ApiPropertyOptional({ description: 'Optional partial refund amount in minor units; omit for full refund.' })
  amountMinor?: number;

  @ApiPropertyOptional({ enum: ['duplicate', 'fraudulent', 'requested_by_customer'] })
  reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
}

export class RefundRecordDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  paymentTransactionId!: string;

  @ApiProperty()
  stripeRefundId!: string;

  @ApiProperty()
  amount!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  status!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;
}

export class DirectInviteLinkResponseDto {
  @ApiProperty()
  inviteToken!: string;

  @ApiProperty()
  orgId!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  slug!: string | null;

  @ApiProperty()
  directInviteFeePercent!: number;
}

export class CreateTuitionCheckoutIntentDto {
  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  subjectId!: string;

  @ApiPropertyOptional({ default: 0 })
  extraLessonsPerWeek?: number;

  @ApiPropertyOptional({ enum: ['group', 'one_on_one'], default: 'group' })
  selectedFormat?: TuitionClassFormat;

  @ApiPropertyOptional()
  discountCode?: string;

  @ApiPropertyOptional()
  inviteToken?: string;

  @ApiPropertyOptional()
  paymentMethodId?: string;
}

export class TuitionCheckoutIntentResponseDto {
  @ApiProperty()
  subscriptionId!: string;

  @ApiProperty()
  stripeSubscriptionId!: string;

  @ApiProperty()
  clientSecret!: string;

  @ApiProperty()
  amountDue!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ enum: ['marketplace', 'direct_invite'] })
  acquisitionSource!: string;

  @ApiProperty()
  appliedPlatformFeeBps!: number;

  @ApiProperty()
  basePriceMinor!: number;

  @ApiProperty()
  extraLessonsCostMinor!: number;

  @ApiProperty()
  oneOnOneCostMinor!: number;

  @ApiProperty()
  totalPriceMinor!: number;

  @ApiProperty()
  totalLessonsPerWeek!: number;

  @ApiProperty()
  totalLessonsPerInterval!: number;

  @ApiPropertyOptional()
  paymentStatus?: string;

  @ApiPropertyOptional()
  requiresAction?: boolean;
}

export class SavedPaymentMethodDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  brand!: string;

  @ApiProperty()
  last4!: string;

  @ApiProperty()
  expMonth!: number;

  @ApiProperty()
  expYear!: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  funding!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  country!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  cardholderName!: string | null;

  @ApiProperty()
  isDefault!: boolean;
}

export class PaymentMethodsListResponseDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  defaultPaymentMethodId!: string | null;

  @ApiProperty({ type: () => [SavedPaymentMethodDto] })
  paymentMethods!: SavedPaymentMethodDto[];
}

export class CreateSetupIntentResponseDto {
  @ApiProperty()
  setupIntentId!: string;

  @ApiProperty()
  clientSecret!: string;

  @ApiProperty()
  customerId!: string;
}

export class ConfirmPaymentMethodDto {
  @ApiPropertyOptional({ default: true })
  setDefault?: boolean;
}

export class BatchTuitionItemDto {
  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  planId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty()
  subjectId!: string;

  @ApiPropertyOptional()
  classroomId?: string;

  @ApiPropertyOptional({ default: 0 })
  extraLessonsPerWeek?: number;

  @ApiPropertyOptional({ enum: ['group', 'one_on_one'], default: 'group' })
  selectedFormat?: TuitionClassFormat;

  @ApiPropertyOptional()
  discountCode?: string;

  @ApiPropertyOptional()
  inviteToken?: string;
}

export class BatchTuitionCheckoutDto {
  @ApiProperty({ type: () => [BatchTuitionItemDto] })
  items!: BatchTuitionItemDto[];

  @ApiPropertyOptional()
  paymentMethodId?: string;
}

export class BatchTuitionConfirmDto {
  @ApiProperty({ type: [String] })
  subscriptionIds!: string[];
}
