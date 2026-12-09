export class LessonCancelledEvent {
  static readonly eventName = 'LessonCancelledEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      reason?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
