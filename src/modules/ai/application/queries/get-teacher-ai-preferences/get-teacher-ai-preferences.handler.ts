import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IAiTeacherPreferenceRepository } from '../../../domain';
import {
  AiTeacherPreferenceDto,
  mapAiTeacherPreferenceToDto,
} from '../dto';
import { GetTeacherAiPreferencesQuery } from './get-teacher-ai-preferences.query';

@QueryHandler(GetTeacherAiPreferencesQuery)
export class GetTeacherAiPreferencesHandler
  implements
    IQueryHandler<
      GetTeacherAiPreferencesQuery,
      Omit<AiTeacherPreferenceDto, 'id' | 'updatedAt'> & {
        id: string | null;
        updatedAt: Date | null;
      }
    >
{
  constructor(
    private readonly preferenceRepository: IAiTeacherPreferenceRepository,
  ) {}

  public async execute(query: GetTeacherAiPreferencesQuery): Promise<
    Omit<AiTeacherPreferenceDto, 'id' | 'updatedAt'> & {
      id: string | null;
      updatedAt: Date | null;
    }
  > {
    const preference = await this.preferenceRepository.findByOrgAndTeacher(
      query.orgId,
      query.teacherId,
    );
    if (!preference) {
      return {
        id: null,
        orgId: query.orgId,
        teacherId: query.teacherId,
        tone: 'warm',
        defaultModel: null,
        voiceEnabled: false,
        customNotes: null,
        updatedAt: null,
      };
    }

    return mapAiTeacherPreferenceToDto(preference);
  }
}
