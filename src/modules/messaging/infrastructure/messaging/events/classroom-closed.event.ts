export class ClassroomClosedEvent {
  static readonly eventName = 'ClassroomClosedEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
