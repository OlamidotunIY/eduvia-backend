export class CreateAiConversationCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly title?: string | null,
  ) {}
}
