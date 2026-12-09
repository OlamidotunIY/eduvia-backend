import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IAiConversationRepository } from '../../../domain';
import {
  AiConversationSummaryDto,
  mapAiConversationSummaryToDto,
} from '../dto';
import { ListAiConversationsQuery } from './list-ai-conversations.query';

export interface ListAiConversationsResult {
  items: AiConversationSummaryDto[];
  total: number;
}

@QueryHandler(ListAiConversationsQuery)
export class ListAiConversationsHandler
  implements
    IQueryHandler<ListAiConversationsQuery, ListAiConversationsResult>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
  ) {}

  public async execute(
    query: ListAiConversationsQuery,
  ): Promise<ListAiConversationsResult> {
    const [conversations, total] = await Promise.all([
      this.conversationRepository.findByTeacherAndOrg(
        query.orgId,
        query.teacherId,
        {
          status: query.status,
          limit: query.limit,
          offset: query.offset,
        },
      ),
      this.conversationRepository.countByTeacherAndOrg(
        query.orgId,
        query.teacherId,
        query.status,
      ),
    ]);

    return {
      items: conversations.map(mapAiConversationSummaryToDto),
      total,
    };
  }
}
