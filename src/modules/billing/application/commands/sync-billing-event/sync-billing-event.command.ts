export class SyncBillingEventCommand {
  constructor(
    public readonly payload: {
      type: 'plan-created' | 'account-created' | 'org-created' | 'parent-created';
      data: Record<string, unknown>;
      correlationId?: string;
    },
  ) {}
}
