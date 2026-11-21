import { BaseEntityId } from '@modules/shared/domain';

export class AiKnowledgeDocumentId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiKnowledgeDocumentId {
    return new AiKnowledgeDocumentId(this.nextValue());
  }

  public static from(value: string): AiKnowledgeDocumentId {
    return new AiKnowledgeDocumentId(value);
  }
}
