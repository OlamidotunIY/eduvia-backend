import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import { UpdateSubscriptionPlanCommand } from './update-subscription-plan.command';
import {
  ISubscriptionPlanRepository,
  SubscriptionPlanNotFoundError,
} from '../../../domain';

@CommandHandler(UpdateSubscriptionPlanCommand)
export class UpdateSubscriptionPlanHandler
  implements ICommandHandler<UpdateSubscriptionPlanCommand, void>
{
  constructor(
    private readonly planRepository: ISubscriptionPlanRepository,
  ) {}

  async execute(command: UpdateSubscriptionPlanCommand): Promise<void> {
    const plan = await this.planRepository.findById(command.planId);
    if (!plan || plan.orgId !== command.orgId) {
      throw new SubscriptionPlanNotFoundError(command.planId);
    }

    const nextActive = command.updates.isActive ?? plan.isActive;
    const nextAppliesToAll =
      command.updates.appliesToAllSubjects ?? plan.appliesToAllSubjects;
    const nextSubjectIds =
      command.updates.subjectIds ?? plan.subjectIds;

    if (nextActive) {
      const otherActivePlans = (
        await this.planRepository.findByOrgId(command.orgId, true)
      ).filter((p) => p.id.toString() !== plan.id.toString());

      if (nextAppliesToAll) {
        const conflictDefault = otherActivePlans.find((p) => p.appliesToAllSubjects);
        if (conflictDefault) {
          throw new BusinessRuleViolationError(
            'Another active default tuition plan already exists for this organization.',
          );
        }
      } else {
        for (const other of otherActivePlans) {
          if (other.appliesToAllSubjects) continue;
          const overlap = nextSubjectIds.find((sid) => other.coversSubject(sid));
          if (overlap) {
            throw new BusinessRuleViolationError(
              `Subject '${overlap}' is already assigned to active plan '${other.name}'.`,
            );
          }
        }
      }
    }

    plan.updateDetails(command.updates);
    await this.planRepository.save(plan);
  }
}
