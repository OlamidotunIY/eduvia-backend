export class StudentCredentialsAccountRequestedEvent {
  static readonly eventName = 'StudentCredentialsAccountRequestedEvent';

  constructor(
    public readonly payload: {
      userId: string;
      email: string;
      passwordHash: string;
      scope?: string;
    },
    public readonly correlationId?: string,
  ) {}
}
