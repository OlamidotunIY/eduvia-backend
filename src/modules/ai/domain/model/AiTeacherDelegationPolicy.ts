import { AggregateRoot } from '@modules/shared/domain';
import {
  AiDelegationCategory,
  AiDelegationMode,
  AiDelegationPolicyId,
} from '../value-objects';

export interface AiDelegationConstraints {
  allowedTools?: string[];
  blockedTools?: string[];
  allowedClassroomIds?: string[];
  maxActionsPerHour?: number;
}

export interface AiTeacherDelegationPolicyProps {
  id: AiDelegationPolicyId;
  orgId: string;
  teacherId: string;
  category: AiDelegationCategory;
  mode: AiDelegationMode;
  constraints: AiDelegationConstraints | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AiTeacherDelegationPolicy extends AggregateRoot<AiDelegationPolicyId> {
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private readonly _category: AiDelegationCategory;
  private _mode: AiDelegationMode;
  private _constraints: AiDelegationConstraints | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;

  protected constructor(props: AiTeacherDelegationPolicyProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._category = props.category;
    this._mode = props.mode;
    this._constraints = props.constraints;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
  }

  public static create(props: {
    id?: AiDelegationPolicyId;
    orgId: string;
    teacherId: string;
    category: AiDelegationCategory;
    mode?: AiDelegationMode;
    constraints?: AiDelegationConstraints | null;
  }): AiTeacherDelegationPolicy {
    const now = new Date();
    return new AiTeacherDelegationPolicy({
      id: props.id ?? AiDelegationPolicyId.create(),
      orgId: props.orgId,
      teacherId: props.teacherId,
      category: props.category,
      mode: props.mode ?? AiDelegationMode.ALWAYS_ASK,
      constraints: props.constraints ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(
    props: AiTeacherDelegationPolicyProps,
  ): AiTeacherDelegationPolicy {
    return new AiTeacherDelegationPolicy(props);
  }

  public updatePolicy(
    mode: AiDelegationMode,
    constraints?: AiDelegationConstraints | null,
  ): void {
    this._mode = mode;
    if (constraints !== undefined) {
      this._constraints = constraints;
    }
    this._updatedAt = new Date();
  }

  public canAutoExecute(params: {
    toolName: string;
    alwaysRequireApproval: boolean;
    args: Record<string, any>;
    recentAutoExecutionsLastHour?: number;
  }): boolean {
    if (params.alwaysRequireApproval) {
      return false;
    }
    if (this._mode === AiDelegationMode.ALWAYS_ASK) {
      return false;
    }
    const constraints = this._constraints;
    if (constraints?.blockedTools?.includes(params.toolName)) {
      return false;
    }
    if (this._mode === AiDelegationMode.PRE_AUTHORIZED) {
      return true;
    }

    // RESTRICTED_AUTONOMOUS enforces JSON constraints strictly.
    if (
      constraints?.allowedTools &&
      constraints.allowedTools.length > 0 &&
      !constraints.allowedTools.includes(params.toolName)
    ) {
      return false;
    }
    if (
      constraints?.allowedClassroomIds &&
      constraints.allowedClassroomIds.length > 0
    ) {
      const classroomId = params.args?.classroomId;
      if (
        typeof classroomId !== 'string' ||
        !constraints.allowedClassroomIds.includes(classroomId)
      ) {
        return false;
      }
    }
    if (
      typeof constraints?.maxActionsPerHour === 'number' &&
      constraints.maxActionsPerHour >= 0
    ) {
      const recentCount = params.recentAutoExecutionsLastHour ?? 0;
      if (recentCount >= constraints.maxActionsPerHour) {
        return false;
      }
    }
    return true;
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get teacherId(): string {
    return this._teacherId;
  }

  public get category(): AiDelegationCategory {
    return this._category;
  }

  public get mode(): AiDelegationMode {
    return this._mode;
  }

  public get constraints(): AiDelegationConstraints | null {
    return this._constraints;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }
}
