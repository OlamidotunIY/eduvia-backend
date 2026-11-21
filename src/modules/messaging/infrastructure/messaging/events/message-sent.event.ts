export class MessageSentEvent {
  static readonly eventName = 'MessageSentEvent';

  constructor(
    public readonly payload: {
      messageId: string;
      conversationId: string;
      senderId: string;
      content: string;
      attachmentUrl?: string | null;
      sentAt: Date | string;
    },
    public readonly correlationId?: string,
  ) {}
}
