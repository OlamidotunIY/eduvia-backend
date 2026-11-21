export class SubscriptionPaymentFailedEvent {
  static readonly eventName = 'SubscriptionPaymentFailedEvent';

  constructor(
    public readonly payload: {
      userId?: string;
      parentId?: string;
      orgId?: string;
      reason?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
