export class StudentRemovedFromClassroomEvent {
  static readonly eventName = 'StudentRemovedFromClassroomEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
      studentId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
