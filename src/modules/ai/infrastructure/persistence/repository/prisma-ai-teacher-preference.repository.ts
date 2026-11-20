import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { AITeacherPreference as PrismaAITeacherPreference } from '@generated/prisma/client';
import {
  AiTeacherPreference,
  AiTeacherPreferenceId,
  IAiTeacherPreferenceRepository,
} from '../../../domain';
import { AiTeacherPreferenceMapper } from '../mappers/ai-teacher-preference.mapper';

@Injectable()
export class PrismaAiTeacherPreferenceRepository
  extends PrismaBaseRepository<
    AiTeacherPreferenceId,
    AiTeacherPreference,
    PrismaAITeacherPreference
  >
  implements IAiTeacherPreferenceRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly preferenceMapper: AiTeacherPreferenceMapper,
  ) {
    super(prisma, preferenceMapper);
  }

  protected get delegate(): any {
    return this.prisma.aITeacherPreference;
  }

  public async findByOrgAndTeacher(
    orgId: string,
    teacherId: string,
  ): Promise<AiTeacherPreference | null> {
    const record = await this.prisma.aITeacherPreference.findUnique({
      where: {
        orgId_teacherId: { orgId, teacherId },
      },
    });
    return record ? this.preferenceMapper.toDomain(record) : null;
  }

  public override async save(entity: AiTeacherPreference): Promise<void> {
    const data = this.preferenceMapper.toPersistence(entity);
    await this.prisma.aITeacherPreference.upsert({
      where: {
        orgId_teacherId: { orgId: data.orgId, teacherId: data.teacherId },
      },
      create: {
        id: data.id,
        orgId: data.orgId,
        teacherId: data.teacherId,
        tone: data.tone,
        defaultModel: data.defaultModel,
        voiceEnabled: data.voiceEnabled,
        customNotes: data.customNotes,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      update: {
        tone: data.tone,
        defaultModel: data.defaultModel,
        voiceEnabled: data.voiceEnabled,
        customNotes: data.customNotes,
        updatedAt: data.updatedAt,
      },
    });
  }
}
