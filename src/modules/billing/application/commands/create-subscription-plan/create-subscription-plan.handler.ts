import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import { CreateSubscriptionPlanCommand } from './create-subscription-plan.command';
import {
  BillingModel,
  ensureOrgBillingAccount,
  IOrgBillingAccountRepository,
  ISubscriptionPlanRepository,
  SubscriptionPlan,
  UnconnectedPaymentProviderError,
} from '../../../domain';

@CommandHandler(CreateSubscriptionPlanCommand)
export class CreateSubscriptionPlanHandler
  implements ICommandHandler<CreateSubscriptionPlanCommand, string>
{
  constructor(
    private readonly planRepository: ISubscriptionPlanRepository,
    private readonly accountRepository: IOrgBillingAccountRepository,
  ) {}

  async execute(command: CreateSubscriptionPlanCommand): Promise<string> {
    const account = await ensureOrgBillingAccount(
      command.orgId,
      this.accountRepository,
    );

    if (
      account.billingModel === BillingModel.marketplace &&
      !account.canCreateMarketplacePlan() &&
      process.env.REQUIRE_CONNECT_FOR_PLANS === 'true'
    ) {
      throw new UnconnectedPaymentProviderError(command.orgId);
    }

    const appliesToAllSubjects = Boolean(command.options?.appliesToAllSubjects);
    const targetSubjectIds = appliesToAllSubjects
      ? []
      : Array.from(
          new Set(
            [
              ...(command.options?.subjectIds ?? []),
              ...(command.subjectId ? [command.subjectId] : []),
            ].filter(Boolean),
          ),
        );

    const existingActivePlans = await this.planRepository.findByOrgId(
      command.orgId,
      true,
    );

    if (appliesToAllSubjects) {
      const existingDefault = existingActivePlans.find(
        (p) => p.appliesToAllSubjects,
      );
      if (existingDefault) {
        throw new BusinessRuleViolationError(
          'An active default organization tuition plan already exists. Update it instead.',
        );
      }
    } else {
      for (const existing of existingActivePlans) {
        if (existing.appliesToAllSubjects) continue;
        const overlap = targetSubjectIds.find((sid) => existing.coversSubject(sid));
        if (overlap) {
          throw new BusinessRuleViolationError(
            `Subject '${overlap}' is already assigned to active plan '${existing.name}'.`,
          );
        }
      }
    }

    const plan = SubscriptionPlan.create({
      orgId: command.orgId,
      subjectId: command.subjectId ?? null,
      appliesToAllSubjects,
      subjectIds: targetSubjectIds,
      name: command.name,
      description: command.description,
      priceAmount: command.priceAmount,
      currency: command.currency,
      billingInterval: command.billingInterval,
      lessonsPerWeek: command.options?.lessonsPerWeek,
      lessonsPerInterval: command.lessonsPerInterval,
      defaultFormat: command.options?.defaultFormat,
      allowOneOnOneUpgrade: command.options?.allowOneOnOneUpgrade,
      oneOnOneUpgradeAmount: command.options?.oneOnOneUpgradeAmount,
      allowExtraLessons: command.options?.allowExtraLessons,
      maxExtraLessonsPerWeek: command.options?.maxExtraLessonsPerWeek,
    });

    await this.planRepository.save(plan);
    return plan.id.toString();
  }
}
