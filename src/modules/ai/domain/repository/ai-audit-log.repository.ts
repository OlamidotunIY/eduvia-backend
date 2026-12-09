import { BaseRepository } from '@modules/shared/domain';
import { AiAuditLogId } from '../value-objects';
import { AiAuditLog } from '../model/AiAuditLog';

export abstract class IAiAuditLogRepository extends BaseRepository<
  AiAuditLog,
  AiAuditLogId
> {
  public abstract findByConversationId(
    conversationId: string,
    limit?: number,
  ): Promise<AiAuditLog[]>;
}
