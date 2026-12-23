import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import * as crypto from 'crypto';
import { DeclineOrganizationInvitationCommand } from './decline-org-invitation.command';
import { IOrganizationInvitationRepository } from '../../../domain/repository';
import { OrganizationInvariantError } from '../../../domain';

@CommandHandler(DeclineOrganizationInvitationCommand)
export class DeclineOrganizationInvitationHandler
  implements
    ICommandHandler<
      DeclineOrganizationInvitationCommand,
      { id: string; status: string; orgId: string }
    >
{
  constructor(
    private readonly invitationRepository: IOrganizationInvitationRepository,
  ) {}

  async execute(
    command: DeclineOrganizationInvitationCommand,
  ): Promise<{ id: string; status: string; orgId: string }> {
    const rawToken = command.payload.rawToken.trim();
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    const invitation =
      await this.invitationRepository.findByTokenHash(tokenHash);
    if (!invitation) {
      throw new OrganizationInvariantError('Invalid invitation token');
    }

    invitation.decline();
    await this.invitationRepository.save(invitation);

    return {
      id: invitation.getId(),
      status: invitation.status,
      orgId: invitation.orgId.toString(),
    };
  }
}
