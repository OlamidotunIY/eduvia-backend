export class SendTeacherVoiceTurnCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string,
    public readonly audioBase64: string,
    public readonly audioMimeType: string,
    public readonly filename: string,
    public readonly synthesizeAudio: boolean,
    public readonly voiceName: string,
    public readonly permissionsSnapshot: string[],
    public readonly sessionId?: string | null,
    public readonly correlationId?: string,
    public readonly metadata?: Record<string, any>,
  ) {}
}
