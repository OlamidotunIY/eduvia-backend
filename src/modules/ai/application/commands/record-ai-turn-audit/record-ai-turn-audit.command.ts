import { AiAuditEventType, AiAuditOutcome } from '../../../domain';

export class RecordAiTurnAuditCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string | null,
    public readonly correlationId: string,
    public readonly eventType: AiAuditEventType,
    public readonly outcome: AiAuditOutcome,
    public readonly provider?: string | null,
    public readonly model?: string | null,
    public readonly tokensUsed?: number | null,
    public readonly toolName?: string | null,
    public readonly metadata?: Record<string, any> | null,
  ) {}
}
