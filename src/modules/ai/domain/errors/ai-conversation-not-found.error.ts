import { NotFoundError } from '@modules/shared/domain';

export class AiConversationNotFoundError extends NotFoundError {
  constructor(conversationId: string) {
    super(`AIConversation '${conversationId}' was not found.`);
  }
}
