import { Command } from '@nestjs/cqrs';

export class DeclineOrganizationInvitationCommand extends Command<{
  id: string;
  status: string;
  orgId: string;
}> {
  constructor(
    public readonly payload: {
      rawToken: string;
    },
  ) {
    super();
  }
}
