export class ProposeAiActionCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string | null,
    public readonly correlationId: string,
    public readonly livePermissions: string[],
    public readonly toolName: string,
    public readonly rawArguments: Record<string, any>,
    public readonly humanSummary: string,
    public readonly idempotencyKey: string,
  ) {}
}
