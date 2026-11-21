export class SyncBillingEventCommand {
  constructor(
    public readonly payload: {
      type: 'plan-created' | 'account-created';
      data: any;
      correlationId?: string;
    },
  ) {}
}
