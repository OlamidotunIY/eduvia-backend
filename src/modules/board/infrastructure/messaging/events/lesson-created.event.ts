export class LessonCreatedEvent {
  static readonly eventName = 'LessonCreatedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      orgId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
