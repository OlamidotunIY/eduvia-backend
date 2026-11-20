import { BaseEntityId } from '@modules/shared/domain';

export class AiTeacherPreferenceId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiTeacherPreferenceId {
    return new AiTeacherPreferenceId(this.nextValue());
  }

  public static from(value: string): AiTeacherPreferenceId {
    return new AiTeacherPreferenceId(value);
  }
}
