export class LessonReportSubmittedEvent {
  static readonly eventName = 'LessonReportSubmittedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      studentId: string;
      orgId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
