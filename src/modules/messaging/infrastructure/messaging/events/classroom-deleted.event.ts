export class ClassroomDeletedEvent {
  static readonly eventName = 'ClassroomDeletedEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
