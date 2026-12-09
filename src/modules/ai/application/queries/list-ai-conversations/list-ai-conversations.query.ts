import { AiConversationStatus } from '../../../domain';

export class ListAiConversationsQuery {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly status?: AiConversationStatus,
    public readonly limit = 20,
    public readonly offset = 0,
  ) {}
}
