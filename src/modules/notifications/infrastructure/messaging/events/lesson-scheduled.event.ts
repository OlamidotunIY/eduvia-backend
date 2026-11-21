export class LessonScheduledEvent {
  static readonly eventName = 'LessonScheduledEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      studentId: string;
      scheduledAt?: Date | string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
