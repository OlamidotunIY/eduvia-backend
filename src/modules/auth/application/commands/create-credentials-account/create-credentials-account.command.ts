export class CreateCredentialsAccountCommand {
  constructor(
    public readonly payload: {
      userId: string;
      email: string;
      passwordHash: string;
      scope?: string;
    },
  ) {}
}
