export class StudentEnrolledInClassroomEvent {
  static readonly eventName = 'StudentEnrolledInClassroomEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
      studentId: string;
      orgId?: string;
    },
    public readonly correlationId?: string,
  ) {}
}
