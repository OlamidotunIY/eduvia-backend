export class ConversationClosedEvent {
  static readonly eventName = 'ConversationClosedEvent';

  constructor(
    public readonly payload: {
      conversationId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
