export class SubscriptionPlanCreatedEvent {
  static readonly eventName = 'SubscriptionPlanCreatedEvent';

  constructor(
    public readonly payload: {
      planId: string;
      orgId: string;
      name: string;
      priceAmount: number;
      currency: string;
      billingInterval: any;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
