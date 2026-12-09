import { BaseEntityId } from '@modules/shared/domain';

export class AiConversationId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiConversationId {
    return new AiConversationId(this.nextValue());
  }

  public static from(value: string): AiConversationId {
    return new AiConversationId(value);
  }
}
