import { BaseEntityId } from '@modules/shared/domain';

export class AiAuditLogId extends BaseEntityId {
  private constructor(value: string) {
    super(value);
  }

  public static create(): AiAuditLogId {
    return new AiAuditLogId(this.nextValue());
  }

  public static from(value: string): AiAuditLogId {
    return new AiAuditLogId(value);
  }
}
