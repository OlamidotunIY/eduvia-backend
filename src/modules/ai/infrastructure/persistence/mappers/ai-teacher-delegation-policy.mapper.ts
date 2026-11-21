import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AITeacherDelegationPolicy as PrismaAITeacherDelegationPolicy } from '@generated/prisma/client';
import {
  AiDelegationCategory,
  AiDelegationConstraints,
  AiDelegationMode,
  AiDelegationPolicyId,
  AiTeacherDelegationPolicy,
} from '../../../domain';

@Injectable()
export class AiTeacherDelegationPolicyMapper
  implements IMapper<AiTeacherDelegationPolicy, PrismaAITeacherDelegationPolicy>
{
  public toDomain(
    record: PrismaAITeacherDelegationPolicy,
  ): AiTeacherDelegationPolicy {
    return AiTeacherDelegationPolicy.reconstitute({
      id: AiDelegationPolicyId.from(record.id),
      orgId: record.orgId,
      teacherId: record.teacherId,
      category: record.category as AiDelegationCategory,
      mode: record.mode as AiDelegationMode,
      constraints:
        typeof record.constraints === 'object' && record.constraints !== null
          ? (record.constraints as AiDelegationConstraints)
          : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public toPersistence(
    entity: AiTeacherDelegationPolicy,
  ): PrismaAITeacherDelegationPolicy {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      category: entity.category as any,
      mode: entity.mode as any,
      constraints: (entity.constraints ?? null) as any,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
