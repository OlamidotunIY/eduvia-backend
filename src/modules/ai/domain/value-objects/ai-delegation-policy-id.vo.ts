import { BaseEntityId } from '@modules/shared/domain';

export class AiDelegationPolicyId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiDelegationPolicyId {
    return new AiDelegationPolicyId(this.nextValue());
  }

  public static from(value: string): AiDelegationPolicyId {
    return new AiDelegationPolicyId(value);
  }
}
