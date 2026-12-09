export class PurchaseAiTokenPackCommand {
  constructor(
    public readonly orgId: string,
    public readonly packId?: string,
    public readonly customTokens?: number,
    public readonly paymentReference?: string,
  ) {}
}
