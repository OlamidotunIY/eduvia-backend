import { BaseRepository } from '@modules/shared/domain';
import { AiTeacherPreferenceId } from '../value-objects';
import { AiTeacherPreference } from '../model/AiTeacherPreference';

export abstract class IAiTeacherPreferenceRepository extends BaseRepository<
  AiTeacherPreference,
  AiTeacherPreferenceId
> {
  public abstract findByOrgAndTeacher(
    orgId: string,
    teacherId: string,
  ): Promise<AiTeacherPreference | null>;
}
