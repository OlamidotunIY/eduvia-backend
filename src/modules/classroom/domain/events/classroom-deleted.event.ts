import { BaseDomainEvent } from '@modules/shared/domain';

class ClassroomDeletedEvent extends BaseDomainEvent<ClassroomDeletedEvent.Payload> {
  constructor(
    aggregateId: string,
    payload: ClassroomDeletedEvent.Payload,
    correlationId: string,
  ) {
    super({
      aggregateId,
      eventName: ClassroomDeletedEvent.name,
      payload,
      correlationId,
    });
  }
}

namespace ClassroomDeletedEvent {
  export class Payload {
    constructor(
      public readonly classroomId: string,
      public readonly orgId: string,
      public readonly lessonIds: string[] = [],
    ) {}
  }
}

export { ClassroomDeletedEvent };
