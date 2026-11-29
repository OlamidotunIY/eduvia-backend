export class MessagesStatusUpdatedEvent {
  static readonly eventName = 'MessagesStatusUpdatedEvent';

  constructor(
    public readonly payload: {
      conversationId: string;
      messageIds: string[];
      status: 'delivered' | 'read';
      updatedAt: Date | string;
    },
    public readonly correlationId?: string,
  ) {}
}
