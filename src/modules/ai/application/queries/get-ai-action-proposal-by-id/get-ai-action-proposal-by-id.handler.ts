import { ForbiddenException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  AiActionProposalNotFoundError,
  IAiActionProposalRepository,
} from '../../../domain';
import { AiActionProposalDto, mapAiActionProposalToDto } from '../dto';
import { GetAiActionProposalByIdQuery } from './get-ai-action-proposal-by-id.query';

@QueryHandler(GetAiActionProposalByIdQuery)
export class GetAiActionProposalByIdHandler
  implements
    IQueryHandler<GetAiActionProposalByIdQuery, AiActionProposalDto>
{
  constructor(
    private readonly proposalRepository: IAiActionProposalRepository,
  ) {}

  public async execute(
    query: GetAiActionProposalByIdQuery,
  ): Promise<AiActionProposalDto> {
    const proposal = await this.proposalRepository.findById(query.proposalId);
    if (!proposal) {
      throw new AiActionProposalNotFoundError(query.proposalId);
    }
    if (!proposal.isOwnedBy(query.orgId, query.teacherId)) {
      throw new ForbiddenException(
        'You do not have access to this AI action proposal.',
      );
    }
    return mapAiActionProposalToDto(proposal);
  }
}
