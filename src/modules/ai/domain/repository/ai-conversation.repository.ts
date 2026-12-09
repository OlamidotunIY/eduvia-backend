import { BaseRepository } from '@modules/shared/domain';
import { AiConversationId, AiConversationStatus } from '../value-objects';
import { AiConversation } from '../model/AiConversation';
import { AiMessage } from '../model/AiMessage';

export interface FindAiConversationsOptions {
  status?: AiConversationStatus;
  limit?: number;
  offset?: number;
}

export abstract class IAiConversationRepository extends BaseRepository<
  AiConversation,
  AiConversationId
> {
  public abstract findByIdWithMessages(
    id: AiConversationId | string,
    messageLimit?: number,
  ): Promise<AiConversation | null>;

  public abstract findByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    options?: FindAiConversationsOptions,
  ): Promise<AiConversation[]>;

  public abstract countByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    status?: AiConversationStatus,
  ): Promise<number>;

  public abstract saveWithNewMessages(
    conversation: AiConversation,
    newMessages: AiMessage[],
  ): Promise<void>;
}
