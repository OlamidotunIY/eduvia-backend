export class RejectAiActionProposalCommand {
  constructor(
    public readonly proposalId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
    public readonly reason?: string | null,
    public readonly correlationId?: string,
  ) {}
}
