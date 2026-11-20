export class GetAiConversationDetailQuery {
  constructor(
    public readonly conversationId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly messageLimit = 50,
  ) {}
}
