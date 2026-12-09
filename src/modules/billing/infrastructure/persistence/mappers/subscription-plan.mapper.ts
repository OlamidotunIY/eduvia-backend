import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  BillingInterval,
  SubscriptionPlan,
  SubscriptionPlanId,
  TuitionClassFormat,
} from '../../../domain';
import {
  Prisma,
  SubscriptionPlan as PrismaSubscriptionPlan,
  PlanDiscount as PrismaPlanDiscount,
} from '@generated/prisma/client';
import { PlanDiscountMapper } from './plan-discount.mapper';

export type SubscriptionPlanWithRelations = PrismaSubscriptionPlan & {
  discounts?: PrismaPlanDiscount[];
};

@Injectable()
export class SubscriptionPlanMapper
  implements IMapper<SubscriptionPlan, SubscriptionPlanWithRelations>
{
  constructor(private readonly discountMapper: PlanDiscountMapper) {}

  toDomain(record: SubscriptionPlanWithRelations): SubscriptionPlan {
    const discounts = (record.discounts ?? []).map((d) => this.discountMapper.toDomain(d));
    const parsedSubjectIds = Array.isArray(record.subjectIds)
      ? (record.subjectIds as unknown[]).filter((x): x is string => typeof x === 'string')
      : record.subjectId
        ? [record.subjectId]
        : [];

    return SubscriptionPlan.reconstitute({
      id: SubscriptionPlanId.from(record.id),
      orgId: record.orgId,
      subjectId: record.subjectId,
      appliesToAllSubjects: record.appliesToAllSubjects,
      subjectIds: parsedSubjectIds,
      name: record.name,
      description: record.description,
      priceAmount: record.priceAmount,
      currency: record.currency,
      billingInterval: record.billingInterval as BillingInterval,
      lessonsPerWeek: record.lessonsPerWeek,
      lessonsPerInterval: record.lessonsPerInterval,
      defaultFormat: (record.defaultFormat as TuitionClassFormat) || 'group',
      allowOneOnOneUpgrade: record.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmount: record.oneOnOneUpgradeAmount,
      allowExtraLessons: record.allowExtraLessons,
      maxExtraLessonsPerWeek: record.maxExtraLessonsPerWeek,
      isActive: record.isActive,
      stripeProductId: record.stripeProductId,
      stripePriceId: record.stripePriceId,
      paypalPlanId: record.paypalPlanId,
      discounts,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toPersistence(entity: SubscriptionPlan): SubscriptionPlanWithRelations {
    return {
      id: entity.id.toString(),
      orgId: entity.orgId,
      subjectId: entity.subjectId,
      appliesToAllSubjects: entity.appliesToAllSubjects,
      subjectIds: entity.appliesToAllSubjects
        ? null
        : (entity.subjectIds as unknown as Prisma.JsonValue),
      name: entity.name,
      description: entity.description,
      priceAmount: entity.priceAmount,
      currency: entity.currency,
      billingInterval: entity.billingInterval,
      lessonsPerWeek: entity.lessonsPerWeek,
      lessonsPerInterval: entity.lessonsPerInterval,
      defaultFormat: entity.defaultFormat,
      allowOneOnOneUpgrade: entity.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmount: entity.oneOnOneUpgradeAmount,
      allowExtraLessons: entity.allowExtraLessons,
      maxExtraLessonsPerWeek: entity.maxExtraLessonsPerWeek,
      isActive: entity.isActive,
      stripeProductId: entity.stripeProductId,
      stripePriceId: entity.stripePriceId,
      paypalPlanId: entity.paypalPlanId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      discounts: entity.discounts.map((d) => this.discountMapper.toPersistence(d)),
    };
  }
}
