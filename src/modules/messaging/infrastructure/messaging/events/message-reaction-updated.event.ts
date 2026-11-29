export class MessageReactionUpdatedEvent {
  static readonly eventName = 'MessageReactionUpdatedEvent';

  constructor(
    public readonly payload: {
      conversationId: string;
      messageId: string;
      reactions: Record<string, string[]>;
    },
    public readonly correlationId?: string,
  ) {}
}
