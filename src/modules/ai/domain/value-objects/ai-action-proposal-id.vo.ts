import { BaseEntityId } from '@modules/shared/domain';

export class AiActionProposalId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiActionProposalId {
    return new AiActionProposalId(this.nextValue());
  }

  public static from(value: string): AiActionProposalId {
    return new AiActionProposalId(value);
  }
}
