import { BaseDomainEvent } from '@modules/shared/domain';

class MessagesStatusUpdatedEvent extends BaseDomainEvent<MessagesStatusUpdatedEvent.Payload> {
  constructor(
    aggregateId: string,
    payload: MessagesStatusUpdatedEvent.Payload,
    correlationId: string,
  ) {
    super({
      aggregateId,
      eventName: MessagesStatusUpdatedEvent.name,
      payload,
      correlationId,
    });
  }
}

namespace MessagesStatusUpdatedEvent {
  export class Payload {
    constructor(
      public readonly conversationId: string,
      public readonly messageIds: string[],
      public readonly status: 'delivered' | 'read',
      public readonly updatedAt: Date,
    ) {}
  }
}

export { MessagesStatusUpdatedEvent };
