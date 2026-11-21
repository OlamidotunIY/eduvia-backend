import {
  AiActionExecution,
  AiActionExecutionStatus,
  AiActionProposal,
  AiActionProposalStatus,
  AiActionRiskLevel,
  AiDelegationCategory,
  AiDelegationConstraints,
  AiDelegationMode,
  AiTeacherDelegationPolicy,
} from '../../../domain';

export interface AiActionExecutionDto {
  id: string;
  proposalId: string;
  toolName: string;
  status: AiActionExecutionStatus;
  autoExecuted: boolean;
  result: Record<string, any> | null;
  errorMessage: string | null;
  executedAt: Date;
}

export interface AiActionProposalDto {
  id: string;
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
  executions: AiActionExecutionDto[];
}

export interface ProposeAiActionResultDto {
  proposal: AiActionProposalDto;
  autoExecuted: boolean;
  execution: AiActionExecutionDto | null;
}

export interface AiTeacherDelegationPolicyDto {
  id: string;
  orgId: string;
  teacherId: string;
  category: AiDelegationCategory;
  mode: AiDelegationMode;
  constraints: AiDelegationConstraints | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export function mapAiActionExecutionToDto(
  execution: AiActionExecution,
): AiActionExecutionDto {
  return {
    id: execution.id.unpack(),
    proposalId: execution.proposalId,
    toolName: execution.toolName,
    status: execution.status,
    autoExecuted: execution.autoExecuted,
    result: execution.result,
    errorMessage: execution.errorMessage,
    executedAt: execution.executedAt,
  };
}

export function mapAiActionProposalToDto(
  proposal: AiActionProposal,
): AiActionProposalDto {
  return {
    id: proposal.id.unpack(),
    orgId: proposal.orgId,
    teacherId: proposal.teacherId,
    conversationId: proposal.conversationId,
    correlationId: proposal.correlationId,
    idempotencyKey: proposal.idempotencyKey,
    toolName: proposal.toolName,
    category: proposal.category,
    riskLevel: proposal.riskLevel,
    requiredPermission: proposal.requiredPermission,
    arguments: proposal.arguments,
    argumentsHash: proposal.argumentsHash,
    humanSummary: proposal.humanSummary,
    status: proposal.status,
    rejectionReason: proposal.rejectionReason,
    expiresAt: proposal.expiresAt,
    approvedAt: proposal.approvedAt,
    rejectedAt: proposal.rejectedAt,
    executedAt: proposal.executedAt,
    createdAt: proposal.createdAt,
    updatedAt: proposal.updatedAt,
    executions: proposal.executions.map(mapAiActionExecutionToDto),
  };
}

export function mapAiTeacherDelegationPolicyToDto(
  policy: AiTeacherDelegationPolicy,
): AiTeacherDelegationPolicyDto {
  return {
    id: policy.id.unpack(),
    orgId: policy.orgId,
    teacherId: policy.teacherId,
    category: policy.category,
    mode: policy.mode,
    constraints: policy.constraints,
    createdAt: policy.createdAt,
    updatedAt: policy.updatedAt,
  };
}
