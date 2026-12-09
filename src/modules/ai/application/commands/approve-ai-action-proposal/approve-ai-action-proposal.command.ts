export class ApproveAiActionProposalCommand {
  constructor(
    public readonly proposalId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly fallbackPermissions: string[],
    public readonly correlationId?: string,
  ) {}
}
