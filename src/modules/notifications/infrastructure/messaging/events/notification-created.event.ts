export class NotificationCreatedEvent {
  static readonly eventName = 'NotificationCreatedEvent';

  constructor(
    public readonly payload: {
      recipientId: string;
      notificationId: string;
      type: any;
      title: string;
      body: string;
      channel: any;
      data?: Record<string, any>;
    },
    public readonly correlationId?: string,
  ) {}
}
