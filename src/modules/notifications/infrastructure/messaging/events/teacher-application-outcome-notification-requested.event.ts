export class TeacherApplicationOutcomeNotificationRequestedEvent {
  static readonly eventName = 'TeacherApplicationOutcomeNotificationRequestedEvent';

  constructor(
    public readonly payload: {
      applicantUserId: string;
      outcome: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
