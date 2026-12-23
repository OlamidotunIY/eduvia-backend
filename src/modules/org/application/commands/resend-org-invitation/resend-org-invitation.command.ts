import { Command } from '@nestjs/cqrs';

export class ResendOrganizationInvitationCommand extends Command<{
  id: string;
  rawToken: string;
  expiresAt: Date;
}> {
  constructor(
    public readonly payload: {
      orgId: string;
      invitationId: string;
      callerUserId: string;
      correlationId: string;
    },
  ) {
    super();
  }
}
