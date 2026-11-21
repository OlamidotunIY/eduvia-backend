export class AIJobCreatedEvent {
  static readonly eventName = 'AIJobCreatedEvent';

  constructor(
    public readonly payload: {
      jobId: string;
      type: string;
      relatedEntityId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
