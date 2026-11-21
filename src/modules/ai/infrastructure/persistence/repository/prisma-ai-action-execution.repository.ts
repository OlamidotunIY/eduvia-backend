import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIActionExecution as PrismaAIActionExecution,
  Prisma,
} from '@generated/prisma/client';
import {
  AiActionExecution,
  AiActionExecutionId,
  IAiActionExecutionRepository,
} from '../../../domain';
import { AiActionExecutionMapper } from '../mappers/ai-action-execution.mapper';

@Injectable()
export class PrismaAiActionExecutionRepository
  extends PrismaBaseRepository<
    AiActionExecutionId,
    AiActionExecution,
    PrismaAIActionExecution
  >
  implements IAiActionExecutionRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly executionMapper: AiActionExecutionMapper,
  ) {
    super(prisma, executionMapper);
  }

  protected get delegate(): any {
    return this.prisma.aIActionExecution;
  }

  public override async save(entity: AiActionExecution): Promise<void> {
    const data = this.executionMapper.toPersistence(entity);
    await this.prisma.aIActionExecution.create({
      data: {
        id: data.id,
        proposalId: data.proposalId,
        orgId: data.orgId,
        teacherId: data.teacherId,
        toolName: data.toolName,
        status: data.status as any,
        autoExecuted: data.autoExecuted,
        result:
          data.result === null
            ? Prisma.JsonNull
            : (data.result as Prisma.InputJsonValue),
        errorMessage: data.errorMessage,
        executedAt: data.executedAt,
      },
    });
  }

  public async findByProposalId(
    proposalId: string,
  ): Promise<AiActionExecution[]> {
    const records = await this.prisma.aIActionExecution.findMany({
      where: { proposalId },
      orderBy: { executedAt: 'desc' },
    });
    return records.map((record) => this.executionMapper.toDomain(record));
  }

  public async countRecentAutoExecutions(
    orgId: string,
    teacherId: string,
    since: Date,
  ): Promise<number> {
    return this.prisma.aIActionExecution.count({
      where: {
        orgId,
        teacherId,
        autoExecuted: true,
        executedAt: { gte: since },
      },
    });
  }
}
