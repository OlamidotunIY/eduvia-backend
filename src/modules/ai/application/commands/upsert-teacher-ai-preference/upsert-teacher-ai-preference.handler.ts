import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  AiTeacherPreference,
  IAiTeacherPreferenceRepository,
} from '../../../domain';
import {
  AiTeacherPreferenceDto,
  mapAiTeacherPreferenceToDto,
} from '../../queries/dto';
import { UpsertTeacherAiPreferenceCommand } from './upsert-teacher-ai-preference.command';

@CommandHandler(UpsertTeacherAiPreferenceCommand)
export class UpsertTeacherAiPreferenceHandler
  implements
    ICommandHandler<
      UpsertTeacherAiPreferenceCommand,
      AiTeacherPreferenceDto
    >
{
  constructor(
    private readonly preferenceRepository: IAiTeacherPreferenceRepository,
  ) {}

  public async execute(
    command: UpsertTeacherAiPreferenceCommand,
  ): Promise<AiTeacherPreferenceDto> {
    let preference = await this.preferenceRepository.findByOrgAndTeacher(
      command.orgId,
      command.teacherId,
    );

    if (!preference) {
      preference = AiTeacherPreference.create({
        orgId: command.orgId,
        teacherId: command.teacherId,
        tone: command.tone,
        defaultModel: command.defaultModel,
        voiceEnabled: command.voiceEnabled,
        customNotes: command.customNotes,
      });
    } else {
      preference.update({
        tone: command.tone,
        defaultModel: command.defaultModel,
        voiceEnabled: command.voiceEnabled,
        customNotes: command.customNotes,
      });
    }

    await this.preferenceRepository.save(preference);
    return mapAiTeacherPreferenceToDto(preference);
  }
}
