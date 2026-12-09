export class ExecuteAiReadToolCommand {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string,
    public readonly correlationId: string,
    public readonly livePermissions: string[],
    public readonly toolName: string,
    public readonly argumentsPayload: Record<string, any>,
    public readonly idempotencyKey?: string,
  ) {}
}
