export class GetAiJobByIdQuery {
  constructor(
    public readonly id: string,
    public readonly orgId?: string,
    public readonly actorUserId?: string,
    public readonly enforceOwnership = false,
  ) {}
}
