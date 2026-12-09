export class ConversationReopenedEvent {
  static readonly eventName = 'ConversationReopenedEvent';

  constructor(
    public readonly payload: {
      conversationId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
