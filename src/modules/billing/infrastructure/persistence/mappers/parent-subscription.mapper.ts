import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  EnrollmentAcquisitionSource,
  ParentSubscription,
  ParentSubscriptionId,
  PaymentProvider,
  PlanDiscountId,
  SubscriptionPlanId,
  SubscriptionStatus,
  TuitionClassFormat,
} from '../../../domain';
import { ParentSubscription as PrismaParentSubscription } from '@generated/prisma/client';

@Injectable()
export class ParentSubscriptionMapper
  implements IMapper<ParentSubscription, PrismaParentSubscription>
{
  toDomain(record: PrismaParentSubscription): ParentSubscription {
    return ParentSubscription.reconstitute({
      id: ParentSubscriptionId.from(record.id),
      orgId: record.orgId,
      planId: SubscriptionPlanId.from(record.planId),
      parentId: record.parentId,
      studentId: record.studentId,
      subjectId: record.subjectId,
      provider: record.provider as PaymentProvider,
      providerSubscriptionId: record.providerSubscriptionId,
      stripeCustomerId: record.stripeCustomerId,
      acquisitionSource:
        (record.acquisitionSource as EnrollmentAcquisitionSource) ??
        EnrollmentAcquisitionSource.marketplace,
      appliedPlatformFeeBps: record.appliedPlatformFeeBps,
      extraLessonsPerWeek: record.extraLessonsPerWeek,
      selectedFormat: (record.selectedFormat as TuitionClassFormat) || 'group',
      totalLessonsPerWeek: record.totalLessonsPerWeek,
      totalLessonsPerInterval: record.totalLessonsPerInterval,
      status: record.status as SubscriptionStatus,
      discountId: record.discountId ? PlanDiscountId.from(record.discountId) : null,
      effectivePriceAmount: record.effectivePriceAmount,
      currentPeriodStart: record.currentPeriodStart,
      currentPeriodEnd: record.currentPeriodEnd,
      cancelAtPeriodEnd: record.cancelAtPeriodEnd,
      latestInvoiceId: record.latestInvoiceId,
      cancelledAt: record.cancelledAt,
      cancelReason: record.cancelReason,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  toPersistence(entity: ParentSubscription): PrismaParentSubscription {
    return {
      id: entity.id.toString(),
      orgId: entity.orgId,
      planId: entity.planId.toString(),
      parentId: entity.parentId,
      studentId: entity.studentId,
      subjectId: entity.subjectId,
      provider: entity.provider,
      providerSubscriptionId: entity.providerSubscriptionId,
      stripeCustomerId: entity.stripeCustomerId,
      acquisitionSource: entity.acquisitionSource,
      appliedPlatformFeeBps: entity.appliedPlatformFeeBps,
      extraLessonsPerWeek: entity.extraLessonsPerWeek,
      selectedFormat: entity.selectedFormat,
      totalLessonsPerWeek: entity.totalLessonsPerWeek,
      totalLessonsPerInterval: entity.totalLessonsPerInterval,
      status: entity.status,
      discountId: entity.discountId ? entity.discountId.toString() : null,
      effectivePriceAmount: entity.effectivePriceAmount,
      currentPeriodStart: entity.currentPeriodStart,
      currentPeriodEnd: entity.currentPeriodEnd,
      cancelAtPeriodEnd: entity.cancelAtPeriodEnd,
      latestInvoiceId: entity.latestInvoiceId,
      cancelledAt: entity.cancelledAt,
      cancelReason: entity.cancelReason,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
