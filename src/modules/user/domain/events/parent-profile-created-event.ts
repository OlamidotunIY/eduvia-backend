import { BaseDomainEvent } from '@modules/shared/domain';

class ParentProfileCreatedEvent extends BaseDomainEvent<ParentProfileCreatedEvent.Payload> {
  constructor(
    aggregateId: string,
    payload: ParentProfileCreatedEvent.Payload,
    correlationId: string,
  ) {
    super({
      aggregateId,
      eventName: ParentProfileCreatedEvent.name,
      payload,
      correlationId,
    });
  }
}

namespace ParentProfileCreatedEvent {
  export class Payload {
    constructor(
      public readonly parentProfileId: string,
      public readonly userId: string,
    ) {}
  }
}

export { ParentProfileCreatedEvent };
