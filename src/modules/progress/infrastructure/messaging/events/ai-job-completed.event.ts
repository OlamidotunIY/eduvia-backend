export class AIJobCompletedEvent {
  static readonly eventName = 'AIJobCompletedEvent';

  constructor(
    public readonly payload: {
      type: string;
      relatedEntityId: string;
      output?: { summary?: string; [key: string]: any };
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
