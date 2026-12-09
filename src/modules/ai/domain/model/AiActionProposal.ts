import { createHash } from 'node:crypto';
import { AggregateRoot, BusinessRuleViolationError } from '@modules/shared/domain';
import { InvalidAiProposalStateError } from '../errors';
import {
  AiActionProposalId,
  AiActionProposalStatus,
  AiActionRiskLevel,
  AiDelegationCategory,
} from '../value-objects';
import { AiActionExecution } from './AiActionExecution';

export const AI_ACTION_PROPOSAL_TTL_MS = 15 * 60 * 1000;

export function canonicalJsonStringify(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (value instanceof Date) {
    return JSON.stringify(value.toISOString());
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJsonStringify(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    const serialized = entries
      .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJsonStringify(entry)}`)
      .join(',');
    return `{${serialized}}`;
  }
  return JSON.stringify(value);
}

export function computeCanonicalArgumentsHash(
  args: Record<string, any>,
): string {
  return createHash('sha256')
    .update(canonicalJsonStringify(args), 'utf8')
    .digest('hex');
}

export interface AiActionProposalProps {
  id: AiActionProposalId;
  orgId: string;
  teacherId: string;
  conversationId: string | null;
  correlationId: string;
  idempotencyKey: string;
  toolName: string;
  category: AiDelegationCategory;
  riskLevel: AiActionRiskLevel;
  requiredPermission: string;
  arguments: Record<string, any>;
  argumentsHash: string;
  humanSummary: string;
  status: AiActionProposalStatus;
  rejectionReason: string | null;
  expiresAt: Date;
  approvedAt: Date | null;
  rejectedAt: Date | null;
  executedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  executions?: AiActionExecution[];
}

export class AiActionProposal extends AggregateRoot<AiActionProposalId> {
  private readonly _orgId: string;
  private readonly _teacherId: string;
  private readonly _conversationId: string | null;
  private readonly _correlationId: string;
  private readonly _idempotencyKey: string;
  private readonly _toolName: string;
  private readonly _category: AiDelegationCategory;
  private readonly _riskLevel: AiActionRiskLevel;
  private readonly _requiredPermission: string;
  private readonly _arguments: Record<string, any>;
  private readonly _argumentsHash: string;
  private readonly _humanSummary: string;
  private _status: AiActionProposalStatus;
  private _rejectionReason: string | null;
  private readonly _expiresAt: Date;
  private _approvedAt: Date | null;
  private _rejectedAt: Date | null;
  private _executedAt: Date | null;
  private readonly _createdAt: Date;
  private _updatedAt: Date;
  private readonly _executions: AiActionExecution[];

  protected constructor(props: AiActionProposalProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._teacherId = props.teacherId;
    this._conversationId = props.conversationId;
    this._correlationId = props.correlationId;
    this._idempotencyKey = props.idempotencyKey;
    this._toolName = props.toolName;
    this._category = props.category;
    this._riskLevel = props.riskLevel;
    this._requiredPermission = props.requiredPermission;
    this._arguments = props.arguments ?? {};
    this._argumentsHash = props.argumentsHash;
    this._humanSummary = props.humanSummary;
    this._status = props.status;
    this._rejectionReason = props.rejectionReason;
    this._expiresAt = new Date(props.expiresAt);
    this._approvedAt = props.approvedAt ? new Date(props.approvedAt) : null;
    this._rejectedAt = props.rejectedAt ? new Date(props.rejectedAt) : null;
    this._executedAt = props.executedAt ? new Date(props.executedAt) : null;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
    this._executions = props.executions ? [...props.executions] : [];
  }

  public static create(props: {
    id?: AiActionProposalId;
    orgId: string;
    teacherId: string;
    conversationId?: string | null;
    correlationId: string;
    idempotencyKey: string;
    toolName: string;
    category: AiDelegationCategory;
    riskLevel: AiActionRiskLevel;
    requiredPermission: string;
    arguments: Record<string, any>;
    humanSummary: string;
    ttlMs?: number;
  }): AiActionProposal {
    const now = new Date();
    const sanitizedArgs = props.arguments ?? {};
    const ttlMs = props.ttlMs ?? AI_ACTION_PROPOSAL_TTL_MS;
    return new AiActionProposal({
      id: props.id ?? AiActionProposalId.create(),
      orgId: props.orgId,
      teacherId: props.teacherId,
      conversationId: props.conversationId ?? null,
      correlationId: props.correlationId,
      idempotencyKey: props.idempotencyKey,
      toolName: props.toolName,
      category: props.category,
      riskLevel: props.riskLevel,
      requiredPermission: props.requiredPermission,
      arguments: sanitizedArgs,
      argumentsHash: computeCanonicalArgumentsHash(sanitizedArgs),
      humanSummary: props.humanSummary.trim(),
      status: AiActionProposalStatus.PENDING_APPROVAL,
      rejectionReason: null,
      expiresAt: new Date(now.getTime() + ttlMs),
      approvedAt: null,
      rejectedAt: null,
      executedAt: null,
      createdAt: now,
      updatedAt: now,
      executions: [],
    });
  }

  public static reconstitute(props: AiActionProposalProps): AiActionProposal {
    return new AiActionProposal(props);
  }

  public isOwnedBy(orgId: string, teacherId: string): boolean {
    return this._orgId === orgId && this._teacherId === teacherId;
  }

  public isExpired(now: Date = new Date()): boolean {
    return (
      this._status === AiActionProposalStatus.EXPIRED ||
      now.getTime() > this._expiresAt.getTime()
    );
  }

  public verifyArgumentsIntegrity(): boolean {
    return computeCanonicalArgumentsHash(this._arguments) === this._argumentsHash;
  }

  public markExpired(): void {
    if (this._status === AiActionProposalStatus.PENDING_APPROVAL) {
      this._status = AiActionProposalStatus.EXPIRED;
      this._updatedAt = new Date();
    }
  }

  public approve(now: Date = new Date()): void {
    if (this._status !== AiActionProposalStatus.PENDING_APPROVAL) {
      throw new InvalidAiProposalStateError('approve', this._status);
    }
    if (this.isExpired(now)) {
      throw new BusinessRuleViolationError(
        'Cannot approve an expired AI action proposal.',
      );
    }
    if (!this.verifyArgumentsIntegrity()) {
      throw new BusinessRuleViolationError(
        'AI action proposal argument hash verification failed.',
      );
    }
    this._status = AiActionProposalStatus.APPROVED;
    this._approvedAt = now;
    this._updatedAt = now;
  }

  public reject(reason?: string | null, now: Date = new Date()): void {
    if (this._status !== AiActionProposalStatus.PENDING_APPROVAL) {
      throw new InvalidAiProposalStateError('reject', this._status);
    }
    this._status = AiActionProposalStatus.REJECTED;
    this._rejectionReason = reason?.trim() || null;
    this._rejectedAt = now;
    this._updatedAt = now;
  }

  public markExecuted(now: Date = new Date()): void {
    if (
      this._status !== AiActionProposalStatus.APPROVED &&
      this._status !== AiActionProposalStatus.PENDING_APPROVAL
    ) {
      throw new InvalidAiProposalStateError('execute', this._status);
    }
    if (!this._approvedAt) {
      this._approvedAt = now;
    }
    this._status = AiActionProposalStatus.EXECUTED;
    this._executedAt = now;
    this._updatedAt = now;
  }

  public markFailed(now: Date = new Date()): void {
    if (
      this._status !== AiActionProposalStatus.APPROVED &&
      this._status !== AiActionProposalStatus.PENDING_APPROVAL
    ) {
      throw new InvalidAiProposalStateError('fail', this._status);
    }
    this._status = AiActionProposalStatus.FAILED;
    this._updatedAt = now;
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

  public get idempotencyKey(): string {
    return this._idempotencyKey;
  }

  public get toolName(): string {
    return this._toolName;
  }

  public get category(): AiDelegationCategory {
    return this._category;
  }

  public get riskLevel(): AiActionRiskLevel {
    return this._riskLevel;
  }

  public get requiredPermission(): string {
    return this._requiredPermission;
  }

  public get arguments(): Record<string, any> {
    return this._arguments;
  }

  public get argumentsHash(): string {
    return this._argumentsHash;
  }

  public get humanSummary(): string {
    return this._humanSummary;
  }

  public get status(): AiActionProposalStatus {
    return this._status;
  }

  public get rejectionReason(): string | null {
    return this._rejectionReason;
  }

  public get expiresAt(): Date {
    return new Date(this._expiresAt);
  }

  public get approvedAt(): Date | null {
    return this._approvedAt ? new Date(this._approvedAt) : null;
  }

  public get rejectedAt(): Date | null {
    return this._rejectedAt ? new Date(this._rejectedAt) : null;
  }

  public get executedAt(): Date | null {
    return this._executedAt ? new Date(this._executedAt) : null;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  public get executions(): readonly AiActionExecution[] {
    return this._executions;
  }
}
