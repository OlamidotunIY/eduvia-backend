export class CurriculumNodeDeactivatedEvent {
  static readonly eventName = 'CurriculumNodeDeactivatedEvent';

  constructor(
    public readonly payload: {
      nodeId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
