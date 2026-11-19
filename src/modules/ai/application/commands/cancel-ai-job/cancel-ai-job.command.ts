export class CancelAiJobCommand {
  constructor(
    public readonly id: string,
    public readonly orgId?: string,
    public readonly actorUserId?: string,
    public readonly enforceOwnership = false,
  ) {}
}
