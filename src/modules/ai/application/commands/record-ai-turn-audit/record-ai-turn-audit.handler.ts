import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { AiAuditLog, IAiAuditLogRepository } from '../../../domain';
import { RecordAiTurnAuditCommand } from './record-ai-turn-audit.command';

@CommandHandler(RecordAiTurnAuditCommand)
export class RecordAiTurnAuditHandler
  implements ICommandHandler<RecordAiTurnAuditCommand, void>
{
  constructor(private readonly auditLogRepository: IAiAuditLogRepository) {}

  public async execute(command: RecordAiTurnAuditCommand): Promise<void> {
    await this.auditLogRepository.save(
      AiAuditLog.record({
        orgId: command.orgId,
        teacherId: command.teacherId,
        conversationId: command.conversationId,
        correlationId: command.correlationId,
        eventType: command.eventType,
        outcome: command.outcome,
        provider: command.provider ?? null,
        model: command.model ?? null,
        tokensUsed: command.tokensUsed ?? null,
        toolName: command.toolName ?? null,
        metadata: command.metadata ?? null,
      }),
    );
  }
}
