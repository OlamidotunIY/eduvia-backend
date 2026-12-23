import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort } from '@modules/shared';
import { RevokeOrganizationInvitationCommand } from './revoke-org-invitation.command';
import { IOrganizationInvitationRepository } from '../../../domain/repository';
import {
  OrganizationInvariantError,
  OrganizationPermission,
} from '../../../domain';

@CommandHandler(RevokeOrganizationInvitationCommand)
export class RevokeOrganizationInvitationHandler
  implements
    ICommandHandler<
      RevokeOrganizationInvitationCommand,
      { id: string; status: string }
    >
{
  constructor(
    private readonly invitationRepository: IOrganizationInvitationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
  ) {}

  async execute(
    command: RevokeOrganizationInvitationCommand,
  ): Promise<{ id: string; status: string }> {
    const { payload } = command;

    const authorization =
      await this.authorizationQuery.getEffectiveAuthorization(
        payload.orgId,
        payload.callerUserId,
      );
    if (
      !authorization?.isActive ||
      (!authorization.permissions.includes(OrganizationPermission.MEMBERS_INVITE) &&
        !authorization.permissions.includes(OrganizationPermission.MEMBERS_MANAGE))
    ) {
      throw new OrganizationInvariantError(
        'Caller cannot manage organization invitations',
      );
    }

    const invitation = await this.invitationRepository.findById(
      payload.invitationId,
    );
    if (!invitation || invitation.orgId.value !== payload.orgId) {
      throw new OrganizationInvariantError('Organization invitation not found');
    }

    invitation.revoke();
    await this.invitationRepository.save(invitation);

    return {
      id: invitation.getId(),
      status: invitation.status,
    };
  }
}
