import { IQuery, IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  IOrganizationRepository,
  OrganizationId,
  OrganizationNotFound,
} from '../../../domain';
import { OrganizationPolicyResponseDTO } from '../../../presentation/dto';

export class GetOrganizationPolicyQuery implements IQuery {
  constructor(public readonly orgId: string) {}
}

@QueryHandler(GetOrganizationPolicyQuery)
export class GetOrganizationPolicyHandler
  implements IQueryHandler<GetOrganizationPolicyQuery, OrganizationPolicyResponseDTO>
{
  constructor(private readonly orgRepository: IOrganizationRepository) {}

  async execute(
    query: GetOrganizationPolicyQuery,
  ): Promise<OrganizationPolicyResponseDTO> {
    const org = await this.orgRepository.findById(
      OrganizationId.from(query.orgId),
    );
    if (!org) {
      throw new OrganizationNotFound();
    }

    const policy = org.policy;
    return {
      id: org.getId(),
      orgId: org.getId(),
      minimumBookingNoticeHours: policy.minimumBookingNoticeHours,
      cancellationWindowHours: policy.cancellationWindowHours,
      noShowWaitMinutes: policy.noShowWaitMinutes,
      autoRescheduleOnNoShow: policy.autoRescheduleOnNoShow,
      lessonPlanRequired: policy.lessonPlanRequired,
      reportRequiredWithinHours: policy.reportRequiredWithinHours,
    };
  }
}
