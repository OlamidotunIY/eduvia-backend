import { BaseDomainEvent } from '@modules/shared';

class StudentCredentialsAccountRequestedEvent extends BaseDomainEvent<StudentCredentialsAccountRequestedEvent.Payload> {
  constructor(
    aggregateId: string,
    payload: StudentCredentialsAccountRequestedEvent.Payload,
    correlationId: string,
  ) {
    super({
      aggregateId: String(aggregateId),
      eventName: StudentCredentialsAccountRequestedEvent.name,
      payload,
      correlationId,
    });
  }
}

namespace StudentCredentialsAccountRequestedEvent {
  export class Payload {
    constructor(
      public readonly userId: string,
      public readonly email: string,
      public readonly passwordHash: string,
      public readonly scope: string = 'student',
    ) {}
  }
}

export { StudentCredentialsAccountRequestedEvent };
