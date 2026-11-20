import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AIAuditLog as PrismaAIAuditLog } from '@generated/prisma/client';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditLogId,
  AiAuditOutcome,
} from '../../../domain';

@Injectable()
export class AiAuditLogMapper implements IMapper<AiAuditLog, PrismaAIAuditLog> {
  public toDomain(record: PrismaAIAuditLog): AiAuditLog {
    return AiAuditLog.reconstitute({
      id: AiAuditLogId.from(record.id),
      orgId: record.orgId,
      teacherId: record.teacherId,
      conversationId: record.conversationId,
      correlationId: record.correlationId,
      eventType: record.eventType as AiAuditEventType,
      toolName: record.toolName,
      provider: record.provider,
      model: record.model,
      tokensUsed: record.tokensUsed,
      outcome: record.outcome as AiAuditOutcome,
      metadata:
        typeof record.metadata === 'object' && record.metadata !== null
          ? (record.metadata as Record<string, any>)
          : null,
      createdAt: record.createdAt,
    });
  }

  public toPersistence(entity: AiAuditLog): PrismaAIAuditLog {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      conversationId: entity.conversationId,
      correlationId: entity.correlationId,
      eventType: entity.eventType as any,
      toolName: entity.toolName,
      provider: entity.provider,
      model: entity.model,
      tokensUsed: entity.tokensUsed,
      outcome: entity.outcome as any,
      metadata: entity.metadata as any,
      createdAt: entity.createdAt,
    };
  }
}
