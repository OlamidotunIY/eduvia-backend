import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AIActionExecution as PrismaAIActionExecution } from '@generated/prisma/client';
import {
  AiActionExecution,
  AiActionExecutionId,
  AiActionExecutionStatus,
} from '../../../domain';

@Injectable()
export class AiActionExecutionMapper
  implements IMapper<AiActionExecution, PrismaAIActionExecution>
{
  public toDomain(record: PrismaAIActionExecution): AiActionExecution {
    return AiActionExecution.reconstitute({
      id: AiActionExecutionId.from(record.id),
      proposalId: record.proposalId,
      orgId: record.orgId,
      teacherId: record.teacherId,
      toolName: record.toolName,
      status: record.status as AiActionExecutionStatus,
      autoExecuted: record.autoExecuted,
      result:
        typeof record.result === 'object' && record.result !== null
          ? (record.result as Record<string, any>)
          : null,
      errorMessage: record.errorMessage,
      executedAt: record.executedAt,
    });
  }

  public toPersistence(entity: AiActionExecution): PrismaAIActionExecution {
    return {
      id: entity.id.unpack(),
      proposalId: entity.proposalId,
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      toolName: entity.toolName,
      status: entity.status as any,
      autoExecuted: entity.autoExecuted,
      result: (entity.result ?? null) as any,
      errorMessage: entity.errorMessage,
      executedAt: entity.executedAt,
    };
  }
}
