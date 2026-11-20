export class ArchiveAiConversationCommand {
  constructor(
    public readonly conversationId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
  ) {}
}
