import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import {
  EnrollmentRefundRequestStatus,
  EnrollmentRefundRequestType,
  OrgPayoutMethod,
  OrgPayoutRequestStatus,
  OrgPayoutSchedule,
  TuitionEscrowStatus,
} from '@generated/prisma/client';

export class UpsertOrgPayoutProfileDto {
  @ApiProperty({ enum: OrgPayoutMethod })
  @IsEnum(OrgPayoutMethod)
  method!: OrgPayoutMethod;

  @ApiProperty({ example: 'CA' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8)
  country!: string;

  @ApiProperty({ example: 'CAD' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8)
  currency!: string;

  @ApiProperty({ example: 'Eduvia Learning Academy Ltd.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  accountHolderName!: string;

  @ApiPropertyOptional({ example: 'payouts@academy.org' })
  @IsOptional()
  @IsEmail()
  payoutEmail?: string;

  @ApiPropertyOptional({ example: 'Royal Bank of Canada' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankName?: string;

  @ApiPropertyOptional({ example: '001234567890' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  accountNumber?: string;

  @ApiPropertyOptional({ example: '003-12345' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  routingCode?: string;

  @ApiPropertyOptional({ example: 'ROYCCAT2' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  swiftBic?: string;

  @ApiPropertyOptional({ enum: OrgPayoutSchedule })
  @IsOptional()
  @IsEnum(OrgPayoutSchedule)
  payoutSchedule?: OrgPayoutSchedule;
}

export class OrgPayoutProfileDto {
  @ApiProperty({ nullable: true })
  id!: string | null;

  @ApiProperty()
  orgId!: string;

  @ApiProperty({ enum: OrgPayoutMethod })
  method!: OrgPayoutMethod;

  @ApiProperty()
  country!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  accountHolderName!: string;

  @ApiProperty({ nullable: true })
  payoutEmail!: string | null;

  @ApiProperty({ nullable: true })
  bankName!: string | null;

  @ApiProperty({ nullable: true })
  accountNumberMasked!: string | null;

  @ApiProperty({ nullable: true })
  routingCodeMasked!: string | null;

  @ApiProperty({ enum: OrgPayoutSchedule })
  payoutSchedule!: OrgPayoutSchedule;

  @ApiProperty()
  isConfigured!: boolean;

  @ApiProperty()
  minimumPayoutMinor!: number;

  @ApiProperty({ nullable: true })
  updatedAt!: Date | null;
}

export class RequestOrgPayoutDto {
  @ApiProperty({ example: 5000, description: 'Amount to withdraw in minor units (e.g. cents)' })
  @IsInt()
  @Min(100)
  amountMinor!: number;

  @ApiProperty({ example: 'USD' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(8)
  currency!: string;
}

export class OrgCurrencyBalanceDto {
  @ApiProperty()
  currency!: string;

  @ApiProperty()
  escrowMinor!: number;

  @ApiProperty()
  estimatedOrgEscrowShareMinor!: number;

  @ApiProperty()
  availableMinor!: number;

  @ApiProperty()
  reservedMinor!: number;

  @ApiProperty()
  totalPaidOutMinor!: number;
}

export class TuitionEscrowHoldDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty({ nullable: true })
  parentSubscriptionId!: string | null;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  grossAmountMinor!: number;

  @ApiProperty()
  refundedAmountMinor!: number;

  @ApiProperty()
  appliedPlatformFeeBps!: number;

  @ApiProperty()
  totalPeriodLessons!: number;

  @ApiProperty()
  periodStart!: Date;

  @ApiProperty()
  periodEnd!: Date;

  @ApiProperty({ enum: TuitionEscrowStatus })
  status!: TuitionEscrowStatus;

  @ApiProperty({ nullable: true })
  platformFeeSettledMinor!: number | null;

  @ApiProperty({ nullable: true })
  orgNetSettledMinor!: number | null;

  @ApiProperty({ nullable: true })
  settledAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class LedgerJournalItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  journalType!: string;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  description!: string;

  @ApiProperty()
  amountMinor!: number;

  @ApiProperty()
  referenceType!: string;

  @ApiProperty()
  referenceId!: string;

  @ApiProperty()
  createdAt!: Date;
}

export class OrgPayoutRequestDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  amountMinor!: number;

  @ApiProperty()
  currency!: string;

  @ApiProperty({ enum: OrgPayoutRequestStatus })
  status!: OrgPayoutRequestStatus;

  @ApiProperty({ enum: OrgPayoutMethod })
  method!: OrgPayoutMethod;

  @ApiProperty({ nullable: true })
  externalReference!: string | null;

  @ApiProperty({ nullable: true })
  failureReason!: string | null;

  @ApiProperty({ nullable: true })
  processedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class OrgWalletSummaryDto {
  @ApiProperty({ type: OrgCurrencyBalanceDto, isArray: true })
  balances!: OrgCurrencyBalanceDto[];

  @ApiProperty({ type: OrgPayoutProfileDto })
  payoutProfile!: OrgPayoutProfileDto;

  @ApiProperty({ type: TuitionEscrowHoldDto, isArray: true })
  escrowHolds!: TuitionEscrowHoldDto[];

  @ApiProperty({ type: OrgPayoutRequestDto, isArray: true })
  payoutRequests!: OrgPayoutRequestDto[];

  @ApiProperty({ type: LedgerJournalItemDto, isArray: true })
  recentJournals!: LedgerJournalItemDto[];

  @ApiProperty()
  minimumPayoutMinor!: number;
}

export class CreateEnrollmentRefundRequestDto {
  @ApiProperty({ enum: EnrollmentRefundRequestType })
  @IsEnum(EnrollmentRefundRequestType)
  type!: EnrollmentRefundRequestType;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  missedLessonCount?: number;

  @ApiPropertyOptional({
    example: 5000,
    description: 'Optional requested refund in minor units; auto-prorated if omitted when missedLessonCount is given.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  requestedRefundMinor?: number;

  @ApiProperty({ example: 'Teacher missed 3 of 8 scheduled lessons this month.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class ResolveEnrollmentRefundRequestDto {
  @ApiProperty({ enum: ['approve', 'reject'] })
  @IsEnum(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @ApiPropertyOptional({ example: 5000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  approvedRefundMinor?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  resolutionNotes?: string;
}

export class EnrollmentRefundRequestDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orgId!: string;

  @ApiProperty()
  parentSubscriptionId!: string;

  @ApiProperty()
  escrowHoldId!: string;

  @ApiProperty()
  parentUserId!: string;

  @ApiProperty({ enum: EnrollmentRefundRequestType })
  type!: EnrollmentRefundRequestType;

  @ApiProperty({ nullable: true })
  missedLessonCount!: number | null;

  @ApiProperty({ nullable: true })
  totalPeriodLessons!: number | null;

  @ApiProperty()
  requestedRefundMinor!: number;

  @ApiProperty({ nullable: true })
  approvedRefundMinor!: number | null;

  @ApiProperty()
  currency!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ enum: EnrollmentRefundRequestStatus })
  status!: EnrollmentRefundRequestStatus;

  @ApiProperty({ nullable: true })
  stripeRefundId!: string | null;

  @ApiProperty({ nullable: true })
  resolutionNotes!: string | null;

  @ApiProperty({ nullable: true })
  resolvedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;
}

export class MarkPayoutRequestPaidDto {
  @ApiProperty({ example: 'WISE-TRF-99881122' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  externalReference!: string;
}

export class RejectPayoutRequestDto {
  @ApiProperty({ example: 'Invalid IBAN — funds returned to available balance.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  failureReason!: string;
}
