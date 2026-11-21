export class LessonReportSubmittedEvent {
  static readonly eventName = 'LessonReportSubmittedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      studentId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
