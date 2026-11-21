export class LessonCompletedEvent {
  static readonly eventName = 'LessonCompletedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      orgId: string;
      teacherId?: string;
      studentId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
