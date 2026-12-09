import { BaseEntityId } from '@modules/shared/domain';

export class AiActionExecutionId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiActionExecutionId {
    return new AiActionExecutionId(this.nextValue());
  }

  public static from(value: string): AiActionExecutionId {
    return new AiActionExecutionId(value);
  }
}
