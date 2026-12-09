import {
  AiActionExecutionId,
  AiActionExecutionStatus,
} from '../value-objects';

export interface AiActionExecutionProps {
  id: AiActionExecutionId;
  proposalId: string;
  orgId: string;
  teacherId: string;
  toolName: string;
  status: AiActionExecutionStatus;
  autoExecuted: boolean;
  result: Record<string, any> | null;
  errorMessage: string | null;
  executedAt: Date;
}

export class AiActionExecution {
  public readonly id: AiActionExecutionId;
  private readonly _proposalId: string;
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private readonly _toolName: string;
  private readonly _status: AiActionExecutionStatus;
  private readonly _autoExecuted: boolean;
  private readonly _result: Record<string, any> | null;
  private readonly _errorMessage: string | null;
  private readonly _executedAt: Date;

  protected constructor(props: AiActionExecutionProps) {
    this.id = props.id;
    this._proposalId = props.proposalId;
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._toolName = props.toolName;
    this._status = props.status;
    this._autoExecuted = props.autoExecuted;
    this._result = props.result;
    this._errorMessage = props.errorMessage;
    this._executedAt = new Date(props.executedAt);
  }

  public static createSucceeded(props: {
    id?: AiActionExecutionId;
    proposalId: string;
    orgId: string;
    teacherId: string;
    toolName: string;
    autoExecuted: boolean;
    result: Record<string, any>;
  }): AiActionExecution {
    return new AiActionExecution({
      id: props.id ?? AiActionExecutionId.create(),
      proposalId: props.proposalId,
      orgId: props.orgId,
      teacherId: props.teacherId,
      toolName: props.toolName,
      status: AiActionExecutionStatus.SUCCEEDED,
      autoExecuted: props.autoExecuted,
      result: props.result,
      errorMessage: null,
      executedAt: new Date(),
    });
  }

  public static createFailed(props: {
    id?: AiActionExecutionId;
    proposalId: string;
    orgId: string;
    teacherId: string;
    toolName: string;
    autoExecuted: boolean;
    errorMessage: string;
  }): AiActionExecution {
    return new AiActionExecution({
      id: props.id ?? AiActionExecutionId.create(),
      proposalId: props.proposalId,
      orgId: props.orgId,
      teacherId: props.teacherId,
      toolName: props.toolName,
      status: AiActionExecutionStatus.FAILED,
      autoExecuted: props.autoExecuted,
      result: null,
      errorMessage: props.errorMessage,
      executedAt: new Date(),
    });
  }

  public static reconstitute(
    props: AiActionExecutionProps,
  ): AiActionExecution {
    return new AiActionExecution(props);
  }

  public get proposalId(): string {
    return this._proposalId;
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get teacherId(): string {
    return this._teacherId;
  }

  public get toolName(): string {
    return this._toolName;
  }

  public get status(): AiActionExecutionStatus {
    return this._status;
  }

  public get autoExecuted(): boolean {
    return this._autoExecuted;
  }

  public get result(): Record<string, any> | null {
    return this._result;
  }

  public get errorMessage(): string | null {
    return this._errorMessage;
  }

  public get executedAt(): Date {
    return new Date(this._executedAt);
  }
}
