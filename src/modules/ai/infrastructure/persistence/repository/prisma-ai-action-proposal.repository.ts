import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIActionProposal as PrismaAIActionProposal,
  Prisma,
} from '@generated/prisma/client';
import {
  AiActionProposal,
  AiActionProposalId,
  AiActionProposalStatus,
  FindAiActionProposalsOptions,
  IAiActionProposalRepository,
} from '../../../domain';
import { AiActionProposalMapper } from '../mappers/ai-action-proposal.mapper';

@Injectable()
export class PrismaAiActionProposalRepository
  extends PrismaBaseRepository<
    AiActionProposalId,
    AiActionProposal,
    PrismaAIActionProposal
  >
  implements IAiActionProposalRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly proposalMapper: AiActionProposalMapper,
  ) {
    super(prisma, proposalMapper);
  }

  protected get delegate(): any {
    return this.prisma.aIActionProposal;
  }

  public override async findById(
    id: AiActionProposalId | string,
  ): Promise<AiActionProposal | null> {
    const rawId = typeof id === 'string' ? id : id.unpack();
    const record = await this.prisma.aIActionProposal.findUnique({
      where: { id: rawId },
      include: {
        executions: {
          orderBy: { executedAt: 'desc' },
        },
      },
    });
    return record ? this.proposalMapper.toDomain(record) : null;
  }

  public override async save(entity: AiActionProposal): Promise<void> {
    const data = this.proposalMapper.toPersistence(entity);
    await this.prisma.aIActionProposal.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        orgId: data.orgId,
        teacherId: data.teacherId,
        conversationId: data.conversationId,
        correlationId: data.correlationId,
        idempotencyKey: data.idempotencyKey,
        toolName: data.toolName,
        category: data.category as any,
        riskLevel: data.riskLevel as any,
        requiredPermission: data.requiredPermission,
        arguments: data.arguments as Prisma.InputJsonValue,
        argumentsHash: data.argumentsHash,
        humanSummary: data.humanSummary,
        status: data.status as any,
        rejectionReason: data.rejectionReason,
        expiresAt: data.expiresAt,
        approvedAt: data.approvedAt,
        rejectedAt: data.rejectedAt,
        executedAt: data.executedAt,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      update: {
        status: data.status as any,
        rejectionReason: data.rejectionReason,
        approvedAt: data.approvedAt,
        rejectedAt: data.rejectedAt,
        executedAt: data.executedAt,
        updatedAt: data.updatedAt,
      },
    });
  }

  public async findByOrgTeacherIdempotencyKey(
    orgId: string,
    teacherId: string,
    idempotencyKey: string,
  ): Promise<AiActionProposal | null> {
    const record = await this.prisma.aIActionProposal.findUnique({
      where: {
        orgId_teacherId_idempotencyKey: {
          orgId,
          teacherId,
          idempotencyKey,
        },
      },
      include: {
        executions: {
          orderBy: { executedAt: 'desc' },
        },
      },
    });
    return record ? this.proposalMapper.toDomain(record) : null;
  }

  public async findByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    options?: FindAiActionProposalsOptions,
  ): Promise<AiActionProposal[]> {
    const where: Prisma.AIActionProposalWhereInput = {
      orgId,
      teacherId,
      ...(options?.status ? { status: options.status as any } : {}),
      ...(options?.conversationId
        ? { conversationId: options.conversationId }
        : {}),
    };
    const records = await this.prisma.aIActionProposal.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: options?.limit ?? 20,
      skip: options?.offset ?? 0,
      include: {
        executions: {
          orderBy: { executedAt: 'desc' },
        },
      },
    });
    return records.map((record) => this.proposalMapper.toDomain(record));
  }

  public async findPendingByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    limit = 10,
  ): Promise<AiActionProposal[]> {
    const records = await this.prisma.aIActionProposal.findMany({
      where: {
        orgId,
        teacherId,
        status: AiActionProposalStatus.PENDING_APPROVAL as any,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return records.map((record) => this.proposalMapper.toDomain(record));
  }

  public async countByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    status?: AiActionProposalStatus,
  ): Promise<number> {
    return this.prisma.aIActionProposal.count({
      where: {
        orgId,
        teacherId,
        ...(status ? { status: status as any } : {}),
      },
    });
  }
}
