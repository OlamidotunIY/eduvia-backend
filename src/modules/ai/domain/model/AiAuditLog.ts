import { AggregateRoot } from '@modules/shared/domain';
import {
  AiAuditEventType,
  AiAuditLogId,
  AiAuditOutcome,
} from '../value-objects';

export interface AiAuditLogProps {
  id: AiAuditLogId;
  orgId: string;
  teacherId: string;
  conversationId: string | null;
  correlationId: string;
  eventType: AiAuditEventType;
  toolName: string | null;
  provider: string | null;
  model: string | null;
  tokensUsed: number | null;
  outcome: AiAuditOutcome;
  metadata: Record<string, any> | null;
  createdAt: Date;
}

export class AiAuditLog extends AggregateRoot<AiAuditLogId> {
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private readonly _conversationId: string | null;
  private readonly _correlationId: string;
  private readonly _eventType: AiAuditEventType;
  private readonly _toolName: string | null;
  private readonly _provider: string | null;
  private readonly _model: string | null;
  private readonly _tokensUsed: number | null;
  private readonly _outcome: AiAuditOutcome;
  private readonly _metadata: Record<string, any> | null;
  private readonly _createdAt: Date;

  protected constructor(props: AiAuditLogProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._conversationId = props.conversationId;
    this._correlationId = props.correlationId;
    this._eventType = props.eventType;
    this._toolName = props.toolName;
    this._provider = props.provider;
    this._model = props.model;
    this._tokensUsed = props.tokensUsed;
    this._outcome = props.outcome;
    this._metadata = props.metadata ? { ...props.metadata } : null;
    this._createdAt = new Date(props.createdAt);
  }

  public static record(props: {
    id?: AiAuditLogId;
    orgId: string;
    teacherId: string;
    conversationId?: string | null;
    correlationId: string;
    eventType: AiAuditEventType;
    toolName?: string | null;
    provider?: string | null;
    model?: string | null;
    tokensUsed?: number | null;
    outcome: AiAuditOutcome;
    metadata?: Record<string, any> | null;
  }): AiAuditLog {
    return new AiAuditLog({
      id: props.id ?? AiAuditLogId.create(),
      orgId: props.orgId,
      teacherId: props.teacherId,
      conversationId: props.conversationId ?? null,
      correlationId: props.correlationId,
      eventType: props.eventType,
      toolName: props.toolName ?? null,
      provider: props.provider ?? null,
      model: props.model ?? null,
      tokensUsed: props.tokensUsed ?? null,
      outcome: props.outcome,
      metadata: props.metadata ?? null,
      createdAt: new Date(),
    });
  }

  public static reconstitute(props: AiAuditLogProps): AiAuditLog {
    return new AiAuditLog(props);
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get teacherId(): string {
    return this._teacherId;
  }

  public get conversationId(): string | null {
    return this._conversationId;
  }

  public get correlationId(): string {
    return this._correlationId;
  }

  public get eventType(): AiAuditEventType {
    return this._eventType;
  }

  public get toolName(): string | null {
    return this._toolName;
  }

  public get provider(): string | null {
    return this._provider;
  }

  public get model(): string | null {
    return this._model;
  }

  public get tokensUsed(): number | null {
    return this._tokensUsed;
  }

  public get outcome(): AiAuditOutcome {
    return this._outcome;
  }

  public get metadata(): Record<string, any> | null {
    return this._metadata ? { ...this._metadata } : null;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }
}
