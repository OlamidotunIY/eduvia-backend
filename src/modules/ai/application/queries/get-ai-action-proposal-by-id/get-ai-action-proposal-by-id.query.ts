export class GetAiActionProposalByIdQuery {
  constructor(
    public readonly proposalId: string,
    public readonly orgId: string,
    public readonly teacherId: string,
  ) {}
}
