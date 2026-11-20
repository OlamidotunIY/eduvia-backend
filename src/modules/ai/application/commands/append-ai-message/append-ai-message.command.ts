import { AiInputMode, AiMessageRole } from '../../../domain';

export class AppendAiMessageCommand {
  constructor(
    public readonly conversationId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly role: AiMessageRole,
    public readonly content: string,
    public readonly inputMode: AiInputMode = AiInputMode.TEXT,
    public readonly metadata?: Record<string, any> | null,
    public readonly summaryUpdate?: string | null,
  ) {}
}
