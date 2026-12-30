import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  IOrganizationAuthorizationQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import * as crypto from 'crypto';
import { SendOrganizationInvitationCommand } from './send-org-invitation.command';
import { SendOrganizationInvitationResult } from './send-org-invitation.result';
import {
  IOrganizationInvitationRepository,
  IOrganizationMembershipRepository,
  IOrganizationRepository,
} from '../../../domain/repository';
import {
  InvitationRole,
  OrganizationId,
  OrganizationInvariantError,
  OrganizationInvitation,
  OrganizationPermission,
} from '../../../domain';

@CommandHandler(SendOrganizationInvitationCommand)
export class SendOrganizationInvitationHandler
  implements ICommandHandler<SendOrganizationInvitationCommand, SendOrganizationInvitationResult>
{
  constructor(
    private readonly invitationRepository: IOrganizationInvitationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly organizationRepository?: IOrganizationRepository,
    @Optional()
    private readonly userQuery?: IUserQueryPort,
    @Optional()
    private readonly membershipRepository?: IOrganizationMembershipRepository,
  ) {}

  async execute(
    command: SendOrganizationInvitationCommand,
  ): Promise<SendOrganizationInvitationResult> {
    const { payload } = command;

    const allowedTeamRoles: InvitationRole[] = [
      InvitationRole.ORG_ADMIN,
      InvitationRole.ACADEMIC_COORDINATOR,
      InvitationRole.LEAD_TEACHER,
      InvitationRole.TEACHER,
      InvitationRole.TEACHING_ASSISTANT,
    ];
    if (!allowedTeamRoles.includes(payload.role)) {
      throw new OrganizationInvariantError(
        'Team invitations can only be sent with an organization team role (OrgAdmin, AcademicCoordinator, LeadTeacher, Teacher, or TeachingAssistant). Use Parent Invitations to invite parents.',
      );
    }

    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      payload.orgId,
      payload.callerUserId,
    );

    if (!authorization?.isActive || !authorization.permissions.includes(OrganizationPermission.MEMBERS_INVITE)) {
      throw new OrganizationInvariantError('Caller cannot invite organization members');
    }

    const normalizedEmail = payload.inviteeEmail.trim().toLowerCase();

    const [org, inviter, inviteeUser, existingInvitations] = await Promise.all([
      this.organizationRepository?.findById(OrganizationId.from(payload.orgId)),
      this.userQuery?.getUserById(payload.callerUserId),
      this.userQuery?.getUserByEmail(normalizedEmail),
      this.invitationRepository.findByOrganizationId(payload.orgId),
    ]);

    if (inviteeUser && this.membershipRepository) {
      const existingMembership =
        await this.membershipRepository.findByOrgIdAndUserId(
          payload.orgId,
          inviteeUser.id,
        );
      if (existingMembership && existingMembership.status === 'active') {
        throw new OrganizationInvariantError(
          'This user is already an active member of this organization',
        );
      }
    }

    const now = new Date();
    const duplicatePending = existingInvitations.find(
      (inv) =>
        inv.inviteeEmail.trim().toLowerCase() === normalizedEmail &&
        inv.status === 'pending' &&
        inv.expiresAt > now,
    );
    if (duplicatePending) {
      throw new OrganizationInvariantError(
        'An active invitation is already pending for this email. Use Resend or Revoke from Team & Members.',
      );
    }

    const inviterName = inviter
      ? [inviter.firstName, inviter.lastName].filter(Boolean).join(' ').trim() ||
        inviter.email
      : undefined;

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const invitation = OrganizationInvitation.create({
      orgId: OrganizationId.from(payload.orgId),
      inviterUserId: payload.callerUserId,
      inviteeEmail: normalizedEmail,
      role: payload.role,
      subjects: payload.subjects,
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
    };
  }
}
