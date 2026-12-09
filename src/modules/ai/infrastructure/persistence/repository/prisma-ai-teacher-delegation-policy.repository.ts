import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AITeacherDelegationPolicy as PrismaAITeacherDelegationPolicy,
  Prisma,
} from '@generated/prisma/client';
import {
  AiDelegationCategory,
  AiDelegationPolicyId,
  AiTeacherDelegationPolicy,
  IAiTeacherDelegationPolicyRepository,
} from '../../../domain';
import { AiTeacherDelegationPolicyMapper } from '../mappers/ai-teacher-delegation-policy.mapper';

@Injectable()
export class PrismaAiTeacherDelegationPolicyRepository
  extends PrismaBaseRepository<
    AiDelegationPolicyId,
    AiTeacherDelegationPolicy,
    PrismaAITeacherDelegationPolicy
  >
  implements IAiTeacherDelegationPolicyRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly policyMapper: AiTeacherDelegationPolicyMapper,
  ) {
    super(prisma, policyMapper);
  }

  protected get delegate(): any {
    return this.prisma.aITeacherDelegationPolicy;
  }

  public override async save(entity: AiTeacherDelegationPolicy): Promise<void> {
    const data = this.policyMapper.toPersistence(entity);
    const jsonConstraints =
      data.constraints === null
        ? Prisma.JsonNull
        : (data.constraints as Prisma.InputJsonValue);
    await this.prisma.aITeacherDelegationPolicy.upsert({
      where: {
        orgId_teacherId_category: {
          orgId: data.orgId,
          teacherId: data.teacherId,
          category: data.category as any,
        },
      },
      create: {
        id: data.id,
        orgId: data.orgId,
        teacherId: data.teacherId,
        category: data.category as any,
        mode: data.mode as any,
        constraints: jsonConstraints,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      update: {
        mode: data.mode as any,
        constraints: jsonConstraints,
        updatedAt: data.updatedAt,
      },
    });
  }

  public async findByOrgTeacherCategory(
    orgId: string,
    teacherId: string,
    category: AiDelegationCategory,
  ): Promise<AiTeacherDelegationPolicy | null> {
    const record = await this.prisma.aITeacherDelegationPolicy.findUnique({
      where: {
        orgId_teacherId_category: {
          orgId,
          teacherId,
          category: category as any,
        },
      },
    });
    return record ? this.policyMapper.toDomain(record) : null;
  }

  public async findAllByTeacherAndOrg(
    orgId: string,
    teacherId: string,
  ): Promise<AiTeacherDelegationPolicy[]> {
    const records = await this.prisma.aITeacherDelegationPolicy.findMany({
      where: { orgId, teacherId },
      orderBy: { category: 'asc' },
    });
    return records.map((record) => this.policyMapper.toDomain(record));
  }
}
