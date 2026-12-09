export class ClassroomRecurrenceUpdatedEvent {
  static readonly eventName = 'ClassroomRecurrenceUpdatedEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
