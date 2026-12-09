import { AggregateRoot, BusinessRuleViolationError } from '@modules/shared/domain';
import {
  AiConversationId,
  AiConversationStatus,
  AiInputMode,
  AiMessageRole,
} from '../value-objects';
import { AiMessage } from './AiMessage';

export interface AiConversationProps {
  id: AiConversationId;
  orgId: string;
  teacherId: string;
  title: string | null;
  status: AiConversationStatus;
  summary: string | null;
  lastMessageAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  messages?: AiMessage[];
}

export class AiConversation extends AggregateRoot<AiConversationId> {
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private _title: string | null;
  private _status: AiConversationStatus;
  private _summary: string | null;
  private _lastMessageAt: Date | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;
  private readonly _messages: AiMessage[];

  protected constructor(props: AiConversationProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._title = props.title;
    this._status = props.status;
    this._summary = props.summary;
    this._lastMessageAt = props.lastMessageAt
      ? new Date(props.lastMessageAt)
      : null;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
    this._messages = props.messages ? [...props.messages] : [];
  }

  public static create(props: {
    id?: AiConversationId;
    orgId: string;
    teacherId: string;
    title?: string | null;
  }): AiConversation {
    const now = new Date();
    return new AiConversation({
      id: props.id ?? AiConversationId.create(),
      orgId: props.orgId,
      teacherId: props.teacherId,
      title: props.title?.trim() ? props.title.trim().slice(0, 255) : null,
      status: AiConversationStatus.ACTIVE,
      summary: null,
      lastMessageAt: null,
      createdAt: now,
      updatedAt: now,
      messages: [],
    });
  }

  public static reconstitute(props: AiConversationProps): AiConversation {
    return new AiConversation(props);
  }

  public isOwnedBy(orgId: string, teacherId: string): boolean {
    return this._orgId === orgId && this._teacherId === teacherId;
  }

  public appendMessage(props: {
    role: AiMessageRole;
    content: string;
    inputMode?: AiInputMode;
    metadata?: Record<string, any> | null;
  }): AiMessage {
    if (this._status === AiConversationStatus.ARCHIVED) {
      throw new BusinessRuleViolationError(
        'Cannot append messages to an archived AI conversation.',
      );
    }
    const now = new Date();
    const message = AiMessage.create({
      conversationId: this.id.unpack(),
      orgId: this._orgId,
      role: props.role,
      content: props.content,
      inputMode: props.inputMode ?? AiInputMode.TEXT,
      metadata: props.metadata ?? null,
      createdAt: now,
    });
    this._messages.push(message);
    this._lastMessageAt = now;
    this._updatedAt = now;
    if (!this._title && props.role === AiMessageRole.TEACHER) {
      const compact = props.content.replace(/\s+/g, ' ').trim();
      this._title = compact.slice(0, 80) || 'New conversation';
    }
    return message;
  }

  public updateSummary(summary: string | null): void {
    this._summary = summary?.trim() || null;
    this._updatedAt = new Date();
  }

  public updateTitle(title: string): void {
    const trimmed = title.trim();
    if (!trimmed) {
      throw new BusinessRuleViolationError('Conversation title cannot be empty.');
    }
    this._title = trimmed.slice(0, 255);
    this._updatedAt = new Date();
  }

  public archive(): void {
    if (this._status === AiConversationStatus.ARCHIVED) {
      return;
    }
    this._status = AiConversationStatus.ARCHIVED;
    this._updatedAt = new Date();
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get teacherId(): string {
    return this._teacherId;
  }

  public get title(): string | null {
    return this._title;
  }

  public get status(): AiConversationStatus {
    return this._status;
  }

  public get summary(): string | null {
    return this._summary;
  }

  public get lastMessageAt(): Date | null {
    return this._lastMessageAt ? new Date(this._lastMessageAt) : null;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  public get messages(): AiMessage[] {
    return [...this._messages];
  }
}
