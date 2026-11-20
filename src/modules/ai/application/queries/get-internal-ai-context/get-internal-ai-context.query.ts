export class GetInternalAiContextQuery {
  constructor(
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly conversationId: string,
    public readonly permissions: string[],
    public readonly billingTier: string,
    public readonly includeWorkspaceSummary = true,
  ) {}
}
