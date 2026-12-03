import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PlanDiscountDto {
  @ApiProperty()
  readonly id: string;

  @ApiProperty()
  readonly planId: string;

  @ApiProperty()
  readonly type: string;

  @ApiProperty()
  readonly amount: number;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly currency: string | null;

  @ApiProperty()
  readonly scope: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly parentId: string | null;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  readonly expiresAt: Date | null;

  @ApiProperty()
  readonly isActive: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly code: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  readonly createdAt: Date;

  constructor(
    id: string,
    planId: string,
    type: string,
    amount: number,
    currency: string | null,
    scope: string,
    parentId: string | null,
    expiresAt: Date | null,
    isActive: boolean,
    code: string | null,
    createdAt: Date,
  ) {
    this.id = id;
    this.planId = planId;
    this.type = type;
    this.amount = amount;
    this.currency = currency;
    this.scope = scope;
    this.parentId = parentId;
    this.expiresAt = expiresAt;
    this.isActive = isActive;
    this.code = code;
    this.createdAt = createdAt;
  }
}

export class SubscriptionPlanDto {
  @ApiProperty()
  readonly id: string;

  @ApiProperty()
  readonly orgId: string;

  @ApiProperty()
  readonly subjectId: string;

  @ApiProperty()
  readonly name: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly description: string | null;

  @ApiProperty()
  readonly priceAmount: number;

  @ApiProperty()
  readonly currency: string;

  @ApiProperty({ enum: ['monthly', 'quarterly', 'annually'] })
  readonly billingInterval: string;

  @ApiProperty()
  readonly lessonsPerInterval: number;

  @ApiProperty()
  readonly isActive: boolean;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly stripePriceId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  readonly paypalPlanId: string | null;

  @ApiProperty({ type: () => [PlanDiscountDto] })
  readonly discounts: PlanDiscountDto[];

  @ApiProperty({ type: String, format: 'date-time' })
  readonly createdAt: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  readonly updatedAt: Date;

  constructor(
    id: string,
    orgId: string,
    subjectId: string,
    name: string,
    description: string | null,
    priceAmount: number,
    currency: string,
    billingInterval: string,
    lessonsPerInterval: number,
    isActive: boolean,
    stripePriceId: string | null,
    paypalPlanId: string | null,
    discounts: PlanDiscountDto[],
    createdAt: Date,
    updatedAt: Date,
  ) {
    this.id = id;
    this.orgId = orgId;
    this.subjectId = subjectId;
    this.name = name;
    this.description = description;
    this.priceAmount = priceAmount;
    this.currency = currency;
    this.billingInterval = billingInterval;
    this.lessonsPerInterval = lessonsPerInterval;
    this.isActive = isActive;
    this.stripePriceId = stripePriceId;
    this.paypalPlanId = paypalPlanId;
    this.discounts = discounts;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }
}
