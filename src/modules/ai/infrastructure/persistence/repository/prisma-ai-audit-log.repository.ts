import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIAuditLog as PrismaAIAuditLog,
  Prisma,
} from '@generated/prisma/client';
import {
  AiAuditLog,
  AiAuditLogId,
  IAiAuditLogRepository,
} from '../../../domain';
import { AiAuditLogMapper } from '../mappers/ai-audit-log.mapper';

@Injectable()
export class PrismaAiAuditLogRepository
  extends PrismaBaseRepository<AiAuditLogId, AiAuditLog, PrismaAIAuditLog>
  implements IAiAuditLogRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly auditMapper: AiAuditLogMapper,
  ) {
    super(prisma, auditMapper);
  }

  protected get delegate(): any {
    return this.prisma.aIAuditLog;
  }

  public async findByConversationId(
    conversationId: string,
    limit = 50,
  ): Promise<AiAuditLog[]> {
    const records = await this.prisma.aIAuditLog.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return records.map((record) => this.auditMapper.toDomain(record));
  }

  public override async save(entity: AiAuditLog): Promise<void> {
    const data = this.auditMapper.toPersistence(entity);
    await this.prisma.aIAuditLog.create({
      data: {
        id: data.id,
        orgId: data.orgId,
        teacherId: data.teacherId,
        conversationId: data.conversationId,
        correlationId: data.correlationId,
        eventType: data.eventType,
        toolName: data.toolName,
        provider: data.provider,
        model: data.model,
        tokensUsed: data.tokensUsed,
        outcome: data.outcome,
        metadata: data.metadata
          ? (data.metadata as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        createdAt: data.createdAt,
      },
    });
  }
}
