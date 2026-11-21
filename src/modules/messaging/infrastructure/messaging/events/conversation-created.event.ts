export class ConversationCreatedEvent {
  static readonly eventName = 'ConversationCreatedEvent';

  constructor(
    public readonly payload: {
      conversationId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
