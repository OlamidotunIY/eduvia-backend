import { AiInputMode } from '../../../domain';

export class PrepareTeacherAiStreamCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string,
    public readonly message: string,
    public readonly inputMode: AiInputMode = AiInputMode.TEXT,
    public readonly permissionsSnapshot: string[] = [],
    public readonly sessionId?: string | null,
    public readonly metadata?: Record<string, any>,
    public readonly correlationId?: string,
    public readonly retryMessageId?: string,
  ) {}
}
