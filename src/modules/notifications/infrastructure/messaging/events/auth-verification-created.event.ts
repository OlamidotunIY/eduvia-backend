export class AuthVerificationCreatedEvent {
  static readonly eventName = 'AuthVerificationCreatedEvent';

  constructor(
    public readonly payload: {
      userId: string;
      email: string;
      token: string;
      code: string;
      type: string;
      expiresAt: Date | string;
    },
    public readonly correlationId?: string,
  ) {}
}
