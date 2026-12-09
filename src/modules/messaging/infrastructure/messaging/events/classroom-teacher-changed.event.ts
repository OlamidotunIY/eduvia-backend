export class ClassroomTeacherChangedEvent {
  static readonly eventName = 'ClassroomTeacherChangedEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
      oldTeacherId?: string;
      newTeacherId: string;
    },
    public readonly correlationId?: string,
  ) {}
}
