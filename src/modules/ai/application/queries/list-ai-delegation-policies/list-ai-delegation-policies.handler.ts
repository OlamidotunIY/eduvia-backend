import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  AiDelegationCategory,
  AiDelegationMode,
  IAiTeacherDelegationPolicyRepository,
} from '../../../domain';
import {
  AiTeacherDelegationPolicyDto,
  mapAiTeacherDelegationPolicyToDto,
} from '../dto';
import { ListAiDelegationPoliciesQuery } from './list-ai-delegation-policies.query';

@QueryHandler(ListAiDelegationPoliciesQuery)
export class ListAiDelegationPoliciesHandler
  implements
    IQueryHandler<
      ListAiDelegationPoliciesQuery,
      AiTeacherDelegationPolicyDto[]
    >
{
  constructor(
    private readonly policyRepository: IAiTeacherDelegationPolicyRepository,
  ) {}

  public async execute(
    query: ListAiDelegationPoliciesQuery,
  ): Promise<AiTeacherDelegationPolicyDto[]> {
    const existing = await this.policyRepository.findAllByTeacherAndOrg(
      query.orgId,
      query.teacherId,
    );
    const byCategory = new Map(existing.map((p) => [p.category, p]));

    return Object.values(AiDelegationCategory).map((category) => {
      const policy = byCategory.get(category);
      if (policy) {
        return mapAiTeacherDelegationPolicyToDto(policy);
      }
      return {
        id: `default:${category}`,
        orgId: query.orgId,
        teacherId: query.teacherId,
        category,
        mode: AiDelegationMode.ALWAYS_ASK,
        constraints: null,
        createdAt: null,
        updatedAt: null,
      };
    });
  }
}
