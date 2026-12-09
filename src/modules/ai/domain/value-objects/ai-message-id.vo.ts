import { BaseEntityId } from '@modules/shared/domain';

export class AiMessageId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiMessageId {
    return new AiMessageId(this.nextValue());
  }

  public static from(value: string): AiMessageId {
    return new AiMessageId(value);
  }
}
