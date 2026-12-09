import { MessageId, MessageStatus } from '../value-objects';
import { BusinessRuleViolationError } from '@modules/shared/domain';

export interface MessageAttachmentData {
  id: string;
  name: string;
  size: string;
  mimeType: string;
  url: string;
}

export type MessageReactionsMap = Record<string, string[]>;

export interface MessageProps {
  id: MessageId;
  conversationId: string;
  senderId: string;
  content: string;
  attachmentUrl: string | null;
  attachments?: MessageAttachmentData[];
  reactions?: MessageReactionsMap;
  status: MessageStatus;
  sentAt: Date;
  deliveredAt: Date | null;
  readAt: Date | null;
}

export class Message {
  private _id: MessageId;
  private _conversationId: string;
  private _senderId: string;
  private _content: string;
  private _attachmentUrl: string | null;
  private _attachments: MessageAttachmentData[];
  private _reactions: MessageReactionsMap;
  private _status: MessageStatus;
  private _sentAt: Date;
  private _deliveredAt: Date | null;
  private _readAt: Date | null;

  protected constructor(props: MessageProps) {
    this._id = props.id;
    this._conversationId = props.conversationId;
    this._senderId = props.senderId;
    this._content = props.content;
    this._attachmentUrl = props.attachmentUrl;
    this._attachments = props.attachments ? [...props.attachments] : [];
    this._reactions = props.reactions ? { ...props.reactions } : {};
    this._status = props.status;
    this._sentAt = new Date(props.sentAt);
    this._deliveredAt = props.deliveredAt ? new Date(props.deliveredAt) : null;
    this._readAt = props.readAt ? new Date(props.readAt) : null;
  }

  public static create(props: {
    id?: MessageId;
    conversationId: string;
    senderId: string;
    content: string;
    attachmentUrl?: string | null;
    attachments?: MessageAttachmentData[];
  }): Message {
    const hasAttachments = Boolean(
      props.attachmentUrl || (props.attachments && props.attachments.length > 0),
    );
    if ((!props.content || props.content.trim().length === 0) && !hasAttachments) {
      throw new BusinessRuleViolationError('Message content cannot be empty.');
    }
    const messageId = props.id ?? MessageId.create();
    return new Message({
      id: messageId,
      conversationId: props.conversationId,
      senderId: props.senderId,
      content: (props.content ?? '').trim(),
      attachmentUrl: props.attachmentUrl ?? props.attachments?.[0]?.url ?? null,
      attachments: props.attachments ?? [],
      reactions: {},
      status: MessageStatus.sent,
      sentAt: new Date(),
      deliveredAt: null,
      readAt: null,
    });
  }

  public static reconstitute(props: MessageProps): Message {
    return new Message(props);
  }

  public toggleReaction(userId: string, emoji: string): MessageReactionsMap {
    const cleanEmoji = emoji.trim();
    if (!cleanEmoji) {
      throw new BusinessRuleViolationError('Reaction emoji cannot be empty.');
    }
    const next: MessageReactionsMap = {};
    for (const [key, users] of Object.entries(this._reactions)) {
      next[key] = [...users];
    }

    const currentUsers = next[cleanEmoji] ?? [];
    if (currentUsers.includes(userId)) {
      const filtered = currentUsers.filter((id) => id !== userId);
      if (filtered.length > 0) {
        next[cleanEmoji] = filtered;
      } else {
        delete next[cleanEmoji];
      }
    } else {
      next[cleanEmoji] = [...currentUsers, userId];
    }

    this._reactions = next;
    return this.reactions;
  }

  public markDelivered(): boolean {
    if (!this._deliveredAt) {
      this._deliveredAt = new Date();
      if (this._status === MessageStatus.sent) {
        this._status = MessageStatus.delivered;
        return true;
      }
    }
    return false;
  }

  public markRead(): boolean {
    if (!this._readAt) {
      this._readAt = new Date();
      this._status = MessageStatus.read;
      if (!this._deliveredAt) {
        this._deliveredAt = this._readAt;
      }
      return true;
    }
    return false;
  }

  public get id(): MessageId {
    return this._id;
  }

  public get conversationId(): string {
    return this._conversationId;
  }

  public get senderId(): string {
    return this._senderId;
  }

  public get content(): string {
    return this._content;
  }

  public get attachmentUrl(): string | null {
    return this._attachmentUrl;
  }

  public get attachments(): MessageAttachmentData[] {
    return [...this._attachments];
  }

  public get reactions(): MessageReactionsMap {
    const copy: MessageReactionsMap = {};
    for (const [emoji, users] of Object.entries(this._reactions)) {
      copy[emoji] = [...users];
    }
    return copy;
  }

  public get status(): MessageStatus {
    return this._status;
  }

  public get sentAt(): Date {
    return this._sentAt;
  }

  public get deliveredAt(): Date | null {
    return this._deliveredAt;
  }

  public get readAt(): Date | null {
    return this._readAt;
  }
}
