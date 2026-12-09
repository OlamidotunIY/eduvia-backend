import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ForbiddenException, Optional } from '@nestjs/common';
import {
  AiActionProposalStatus,
  AiConversationNotFoundError,
  IAiActionProposalRepository,
  IAiConversationRepository,
} from '../../../domain';
import {
  AiConversationDetailDto,
  mapAiActionProposalToDto,
  mapAiConversationDetailToDto,
} from '../dto';
import { GetAiConversationDetailQuery } from './get-ai-conversation-detail.query';

@QueryHandler(GetAiConversationDetailQuery)
export class GetAiConversationDetailHandler
  implements
    IQueryHandler<GetAiConversationDetailQuery, AiConversationDetailDto>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
    @Optional()
    private readonly proposalRepository?: IAiActionProposalRepository,
  ) {}

  public async execute(
    query: GetAiConversationDetailQuery,
  ): Promise<AiConversationDetailDto> {
    const conversation =
      await this.conversationRepository.findByIdWithMessages(
        query.conversationId,
        query.messageLimit,
      );
    if (!conversation) {
      throw new AiConversationNotFoundError(query.conversationId);
    }
    if (!conversation.isOwnedBy(query.orgId, query.teacherId)) {
      throw new ForbiddenException(
        'You do not have access to this AI conversation.',
      );
    }

    const pendingProposals = this.proposalRepository
      ? (
          await this.proposalRepository.findByTeacherAndOrg(
            query.orgId,
            query.teacherId,
            {
              conversationId: conversation.id.unpack(),
              status: AiActionProposalStatus.PENDING_APPROVAL,
              limit: 20,
              offset: 0,
            },
          )
        )
          .filter((proposal) => !proposal.isExpired())
          .map(mapAiActionProposalToDto)
      : [];

    return mapAiConversationDetailToDto(conversation, pendingProposals);
  }
}
