import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AITeacherPreference as PrismaAITeacherPreference } from '@generated/prisma/client';
import { AiTeacherPreference, AiTeacherPreferenceId } from '../../../domain';

@Injectable()
export class AiTeacherPreferenceMapper
  implements IMapper<AiTeacherPreference, PrismaAITeacherPreference>
{
  public toDomain(record: PrismaAITeacherPreference): AiTeacherPreference {
    return AiTeacherPreference.reconstitute({
      id: AiTeacherPreferenceId.from(record.id),
      orgId: record.orgId,
      teacherId: record.teacherId,
      tone: record.tone,
      defaultModel: record.defaultModel,
      voiceEnabled: record.voiceEnabled,
      customNotes: record.customNotes,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public toPersistence(
    entity: AiTeacherPreference,
  ): PrismaAITeacherPreference {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      tone: entity.tone,
      defaultModel: entity.defaultModel,
      voiceEnabled: entity.voiceEnabled,
      customNotes: entity.customNotes,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
