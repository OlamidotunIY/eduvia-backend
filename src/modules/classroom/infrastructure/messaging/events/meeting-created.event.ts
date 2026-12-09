export class MeetingCreatedEvent {
  static readonly eventName = 'MeetingCreatedEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      meetingId?: string;
      videoProvider?: string;
      meetLink?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
