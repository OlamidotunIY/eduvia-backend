import { Command } from '@nestjs/cqrs';

export class RevokeOrganizationInvitationCommand extends Command<{
  id: string;
  status: string;
}> {
  constructor(
    public readonly payload: {
      orgId: string;
      invitationId: string;
      callerUserId: string;
    },
  ) {
    super();
  }
}
