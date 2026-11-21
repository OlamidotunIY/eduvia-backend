export class OrgBillingAccountCreatedEvent {
  static readonly eventName = 'OrgBillingAccountCreatedEvent';

  constructor(
    public readonly payload: {
      orgId: string;
      billingModel: any;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
