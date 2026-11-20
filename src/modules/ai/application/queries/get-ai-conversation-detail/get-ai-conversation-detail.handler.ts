import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
import {
  AiConversationNotFoundError,
  IAiConversationRepository,
} from '../../../domain';
import {
  AiConversationDetailDto,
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

    return mapAiConversationDetailToDto(conversation);
  }
}
