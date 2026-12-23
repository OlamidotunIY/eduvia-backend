import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  IOrganizationAuthorizationQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import * as crypto from 'crypto';
import { ResendOrganizationInvitationCommand } from './resend-org-invitation.command';
import {
  IOrganizationInvitationRepository,
  IOrganizationRepository,
} from '../../../domain/repository';
import {
  OrganizationId,
  OrganizationInvariantError,
  OrganizationPermission,
} from '../../../domain';

@CommandHandler(ResendOrganizationInvitationCommand)
export class ResendOrganizationInvitationHandler
  implements
    ICommandHandler<
      ResendOrganizationInvitationCommand,
      { id: string; rawToken: string; expiresAt: Date }
    >
{
  constructor(
    private readonly invitationRepository: IOrganizationInvitationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly organizationRepository?: IOrganizationRepository,
    @Optional()
    private readonly userQuery?: IUserQueryPort,
  ) {}

  async execute(
    command: ResendOrganizationInvitationCommand,
  ): Promise<{ id: string; rawToken: string; expiresAt: Date }> {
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

    const [org, inviter] = await Promise.all([
      this.organizationRepository?.findById(OrganizationId.from(payload.orgId)),
      this.userQuery?.getUserById(payload.callerUserId),
    ]);

    const inviterName = inviter
      ? [inviter.firstName, inviter.lastName].filter(Boolean).join(' ').trim() ||
        inviter.email
      : undefined;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');

    invitation.resend({
      tokenHash,
      rawToken,
      orgName: org?.name,
      inviterName,
      correlationId: payload.correlationId,
    });

    await this.invitationRepository.save(invitation);

    return {
      id: invitation.getId(),
      rawToken,
      expiresAt: invitation.expiresAt,
    };
  }
}
