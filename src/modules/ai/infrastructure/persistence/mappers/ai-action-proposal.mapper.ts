import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIActionExecution as PrismaAIActionExecution,
  AIActionProposal as PrismaAIActionProposal,
} from '@generated/prisma/client';
import {
  AiActionProposal,
  AiActionProposalId,
  AiActionProposalStatus,
  AiActionRiskLevel,
  AiDelegationCategory,
} from '../../../domain';
import { AiActionExecutionMapper } from './ai-action-execution.mapper';

export type PrismaAIActionProposalWithExecutions = PrismaAIActionProposal & {
  executions?: PrismaAIActionExecution[];
};

@Injectable()
export class AiActionProposalMapper
  implements IMapper<AiActionProposal, PrismaAIActionProposal>
{
  constructor(private readonly executionMapper: AiActionExecutionMapper) {}

  public toDomain(
    record: PrismaAIActionProposalWithExecutions,
  ): AiActionProposal {
    const executions = (record.executions ?? []).map((exec) =>
      this.executionMapper.toDomain(exec),
    );
    return AiActionProposal.reconstitute({
      id: AiActionProposalId.from(record.id),
      orgId: record.orgId,
      teacherId: record.teacherId,
      conversationId: record.conversationId,
      correlationId: record.correlationId,
      idempotencyKey: record.idempotencyKey,
      toolName: record.toolName,
      category: record.category as AiDelegationCategory,
      riskLevel: record.riskLevel as AiActionRiskLevel,
      requiredPermission: record.requiredPermission,
      arguments:
        typeof record.arguments === 'object' && record.arguments !== null
          ? (record.arguments as Record<string, any>)
          : {},
      argumentsHash: record.argumentsHash,
      humanSummary: record.humanSummary,
      status: record.status as AiActionProposalStatus,
      rejectionReason: record.rejectionReason,
      expiresAt: record.expiresAt,
      approvedAt: record.approvedAt,
      rejectedAt: record.rejectedAt,
      executedAt: record.executedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      executions,
    });
  }

  public toPersistence(entity: AiActionProposal): PrismaAIActionProposal {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      conversationId: entity.conversationId,
      correlationId: entity.correlationId,
      idempotencyKey: entity.idempotencyKey,
      toolName: entity.toolName,
      category: entity.category as any,
      riskLevel: entity.riskLevel as any,
      requiredPermission: entity.requiredPermission,
      arguments: entity.arguments as any,
      argumentsHash: entity.argumentsHash,
      humanSummary: entity.humanSummary,
      status: entity.status as any,
      rejectionReason: entity.rejectionReason,
      expiresAt: entity.expiresAt,
      approvedAt: entity.approvedAt,
      rejectedAt: entity.rejectedAt,
      executedAt: entity.executedAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
