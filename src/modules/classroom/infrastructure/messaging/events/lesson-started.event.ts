export class LessonStartedEvent {
  static readonly eventName = 'LessonStartedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
