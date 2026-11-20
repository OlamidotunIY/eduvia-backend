import {
  AiInputMode,
  AiMessageId,
  AiMessageRole,
} from '../value-objects';

export interface AiMessageProps {
  id: AiMessageId;
  conversationId: string;
  orgId: string;
  role: AiMessageRole;
  content: string;
  inputMode: AiInputMode;
  metadata: Record<string, any> | null;
  createdAt: Date;
}

export class AiMessage {
  public readonly id: AiMessageId;
  private readonly _conversationId: string;
  private readonly _orgId: string;
  private readonly _role: AiMessageRole;
  private readonly _content: string;
  private readonly _inputMode: AiInputMode;
  private readonly _metadata: Record<string, any> | null;
  private readonly _createdAt: Date;

  private constructor(props: AiMessageProps) {
    this.id = props.id;
    this._conversationId = props.conversationId;
    this._orgId = props.orgId;
    this._role = props.role;
    this._content = props.content;
    this._inputMode = props.inputMode;
    this._metadata = props.metadata ? { ...props.metadata } : null;
    this._createdAt = new Date(props.createdAt);
  }

  public static create(props: {
    id?: AiMessageId;
    conversationId: string;
    orgId: string;
    role: AiMessageRole;
    content: string;
    inputMode?: AiInputMode;
    metadata?: Record<string, any> | null;
    createdAt?: Date;
  }): AiMessage {
    return new AiMessage({
      id: props.id ?? AiMessageId.create(),
      conversationId: props.conversationId,
      orgId: props.orgId,
      role: props.role,
      content: props.content,
      inputMode: props.inputMode ?? AiInputMode.TEXT,
      metadata: props.metadata ?? null,
      createdAt: props.createdAt ?? new Date(),
    });
  }

  public static reconstitute(props: AiMessageProps): AiMessage {
    return new AiMessage(props);
  }

  public get conversationId(): string {
    return this._conversationId;
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get role(): AiMessageRole {
    return this._role;
  }

  public get content(): string {
    return this._content;
  }

  public get inputMode(): AiInputMode {
    return this._inputMode;
  }

  public get metadata(): Record<string, any> | null {
    return this._metadata ? { ...this._metadata } : null;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }
}
