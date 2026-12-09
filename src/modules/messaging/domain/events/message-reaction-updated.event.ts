import { BaseDomainEvent } from '@modules/shared/domain';

class MessageReactionUpdatedEvent extends BaseDomainEvent<MessageReactionUpdatedEvent.Payload> {
  constructor(
    aggregateId: string,
    payload: MessageReactionUpdatedEvent.Payload,
    correlationId: string,
  ) {
    super({
      aggregateId,
      eventName: MessageReactionUpdatedEvent.name,
      payload,
      correlationId,
    });
  }
}

namespace MessageReactionUpdatedEvent {
  export class Payload {
    constructor(
      public readonly conversationId: string,
      public readonly messageId: string,
      public readonly reactions: Record<string, string[]>,
    ) {}
  }
}

export { MessageReactionUpdatedEvent };
