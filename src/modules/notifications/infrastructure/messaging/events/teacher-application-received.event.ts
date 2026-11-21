export class TeacherApplicationReceivedEvent {
  static readonly eventName = 'TeacherApplicationReceivedEvent';

  constructor(
    public readonly payload: {
      orgId: string;
      applicantUserId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
