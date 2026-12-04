import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import { SubscribeParentCommand } from './subscribe-parent.command';
import {
  calculateEnrollmentPrice,
  DuplicateSubscriptionError,
  EnrollmentAcquisitionSource,
  ensureOrgBillingAccount,
  IOrgBillingAccountRepository,
  IParentSubscriptionRepository,
  ISubscriptionPlanRepository,
  ParentSubscription,
  resolvePlatformFeeBps,
  SubscriptionPlanNotFoundError,
} from '../../../domain';

@CommandHandler(SubscribeParentCommand)
export class SubscribeParentHandler
  implements ICommandHandler<SubscribeParentCommand, string>
{
  constructor(
    private readonly subscriptionRepository: IParentSubscriptionRepository,
    private readonly planRepository: ISubscriptionPlanRepository,
    private readonly accountRepository: IOrgBillingAccountRepository,
  ) {}

  async execute(command: SubscribeParentCommand): Promise<string> {
    const plan = await this.planRepository.findById(command.planId);
    if (!plan || plan.orgId !== command.orgId || !plan.isActive) {
      throw new SubscriptionPlanNotFoundError(command.planId);
    }

    const resolvedSubjectId = command.options?.subjectId ?? plan.subjectId;
    if (!resolvedSubjectId) {
      throw new BusinessRuleViolationError(
        'A subjectId is required when subscribing to a default organization tuition plan.',
      );
    }
    if (!plan.coversSubject(resolvedSubjectId)) {
      throw new BusinessRuleViolationError(
        `Plan '${plan.name}' does not cover subject '${resolvedSubjectId}'.`,
      );
    }

    const existingActive = await this.subscriptionRepository.findActiveSubscription(
      command.parentId,
      command.studentId,
      resolvedSubjectId,
      command.orgId,
    );
    if (existingActive) {
      throw new DuplicateSubscriptionError(command.studentId, resolvedSubjectId);
    }

    const extraLessonsPerWeek = command.options?.extraLessonsPerWeek ?? 0;
    const selectedFormat = command.options?.selectedFormat ?? plan.defaultFormat;

    const breakdown = calculateEnrollmentPrice({
      basePriceMinor: plan.priceAmount,
      baseLessonsPerWeek: plan.lessonsPerWeek,
      billingInterval: plan.billingInterval,
      extraLessonsPerWeek,
      maxExtraLessonsPerWeek: plan.maxExtraLessonsPerWeek,
      allowExtraLessons: plan.allowExtraLessons,
      selectedFormat,
      defaultFormat: plan.defaultFormat,
      allowOneOnOneUpgrade: plan.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmountMinor: plan.oneOnOneUpgradeAmount,
    });

    const { discount, effectivePrice } = plan.applyDiscount(
      command.parentId,
      command.discountCode,
      breakdown.totalPriceMinor,
    );

    const orgAccount = await ensureOrgBillingAccount(
      command.orgId,
      this.accountRepository,
    );
    const acquisitionSource =
      command.options?.acquisitionSource ?? EnrollmentAcquisitionSource.marketplace;
    const appliedPlatformFeeBps = resolvePlatformFeeBps(
      orgAccount.planTier,
      acquisitionSource,
      {
        customMarketplaceFeeBps: orgAccount.customMarketplaceFeeBps,
        customDirectInviteFeeBps: orgAccount.customDirectInviteFeeBps,
      },
    );

    const now = new Date();
    const periodEnd = new Date(
      now.getTime() + command.durationDays * 24 * 60 * 60 * 1000,
    );

    const subscription = ParentSubscription.create({
      orgId: command.orgId,
      planId: plan.id,
      parentId: command.parentId,
      studentId: command.studentId,
      subjectId: resolvedSubjectId,
      provider: command.provider,
      providerSubscriptionId: command.providerSubscriptionId,
      acquisitionSource,
      appliedPlatformFeeBps,
      extraLessonsPerWeek,
      selectedFormat,
      totalLessonsPerWeek: breakdown.totalLessonsPerWeek,
      totalLessonsPerInterval: breakdown.totalLessonsPerInterval,
      discountId: discount ? discount.id : null,
      effectivePriceAmount: effectivePrice,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
    });

    await this.subscriptionRepository.save(subscription);
    return subscription.id.toString();
  }
}
