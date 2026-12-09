import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IAiActionProposalRepository } from '../../../domain';
import { AiActionProposalDto, mapAiActionProposalToDto } from '../dto';
import { ListAiActionProposalsQuery } from './list-ai-action-proposals.query';

export interface ListAiActionProposalsResult {
  items: AiActionProposalDto[];
  total: number;
  limit: number;
  offset: number;
}

@QueryHandler(ListAiActionProposalsQuery)
export class ListAiActionProposalsHandler
  implements
    IQueryHandler<ListAiActionProposalsQuery, ListAiActionProposalsResult>
{
  constructor(
    private readonly proposalRepository: IAiActionProposalRepository,
  ) {}

  public async execute(
    query: ListAiActionProposalsQuery,
  ): Promise<ListAiActionProposalsResult> {
    const [proposals, total] = await Promise.all([
      this.proposalRepository.findByTeacherAndOrg(
        query.orgId,
        query.teacherId,
        {
          status: query.status,
          conversationId: query.conversationId,
          limit: query.limit,
          offset: query.offset,
        },
      ),
      this.proposalRepository.countByTeacherAndOrg(
        query.orgId,
        query.teacherId,
        query.status,
      ),
    ]);

    return {
      items: proposals.map(mapAiActionProposalToDto),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }
}
