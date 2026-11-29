export class MessageSentEvent {
  static readonly eventName = 'MessageSentEvent';

  constructor(
    public readonly payload: {
      messageId: string;
      conversationId: string;
      senderId: string;
      content: string;
      attachmentUrl?: string | null;
      attachments?: Array<{
        id: string;
        name: string;
        size: string;
        mimeType: string;
        url: string;
      }>;
      sentAt: Date | string;
    },
    public readonly correlationId?: string,
  ) {}
}
