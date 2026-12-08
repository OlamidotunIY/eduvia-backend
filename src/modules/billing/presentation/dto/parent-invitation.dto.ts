import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export enum ParentInvitationPricingModeDto {
  existing_plan = 'existing_plan',
  custom_price = 'custom_price',
  waived_offline = 'waived_offline',
}

export enum ParentInvitationBillingIntervalDto {
  monthly = 'monthly',
  quarterly = 'quarterly',
  annually = 'annually',
}

export class CreateParentInvitationDto {
  @ApiProperty({ example: 'parent@example.com' })
  @IsEmail()
  inviteeEmail!: string;

  @ApiPropertyOptional({ example: 'Ada Lovelace' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  inviteeName?: string;

  @ApiPropertyOptional({ example: 'Darasimi' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  studentNameHint?: string;

  @ApiProperty({ description: 'Target classroom ID (existing or newly created)' })
  @IsString()
  @MinLength(1)
  classroomId!: string;

  @ApiProperty({ enum: ParentInvitationPricingModeDto })
  @IsEnum(ParentInvitationPricingModeDto)
  pricingMode!: ParentInvitationPricingModeDto;

  @ApiPropertyOptional({
    description: 'Required when pricingMode is existing_plan',
  })
  @IsOptional()
  @IsString()
  planId?: string;

  @ApiPropertyOptional({
    description: 'Price in minor units (e.g. cents) when pricingMode is custom_price',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceAmount?: number;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @ApiPropertyOptional({ enum: ParentInvitationBillingIntervalDto })
  @IsOptional()
  @IsEnum(ParentInvitationBillingIntervalDto)
  billingInterval?: ParentInvitationBillingIntervalDto;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(14)
  lessonsPerWeek?: number;

  @ApiPropertyOptional({ example: 'one_on_one' })
  @IsOptional()
  @IsString()
  selectedFormat?: string;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  expiresInDays?: number;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  personalNote?: string;
}

export class ParentInvitationCheckoutIntentDto {
  @ApiProperty({ description: 'Registered child StudentProfile ID' })
  @IsString()
  @MinLength(1)
  studentId!: string;
}

export class CompleteParentInvitationDto {
  @ApiProperty({ description: 'Registered child StudentProfile ID' })
  @IsString()
  @MinLength(1)
  studentId!: string;

  @ApiPropertyOptional({
    description: 'Stripe PaymentIntent ID for paid invitations',
  })
  @IsOptional()
  @IsString()
  paymentIntentId?: string;
}
