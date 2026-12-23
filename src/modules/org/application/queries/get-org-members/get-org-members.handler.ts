import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import {
  IOrganizationAuthorizationQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import { GetOrganizationMembersQuery } from './get-org-members.query';
import { OrganizationMemberDTO } from './get-org-members.dto';
import {
  IOrganizationInvitationRepository,
  IOrganizationMembershipRepository,
} from '../../../domain/repository';
import {
  InvitationStatus,
  OrganizationInvariantError,
  OrganizationPermission,
} from '../../../domain';

@QueryHandler(GetOrganizationMembersQuery)
export class GetOrganizationMembersHandler
  implements IQueryHandler<GetOrganizationMembersQuery, OrganizationMemberDTO[]>
{
  constructor(
    private readonly membershipRepository: IOrganizationMembershipRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    private readonly userQuery: IUserQueryPort,
    @Optional()
    private readonly invitationRepository?: IOrganizationInvitationRepository,
  ) {}

  async execute(
    query: GetOrganizationMembersQuery,
  ): Promise<OrganizationMemberDTO[]> {
    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      query.orgId,
      query.callerUserId,
    );

    if (
      !authorization?.isActive ||
      !authorization.permissions.includes(OrganizationPermission.MEMBERS_READ)
    ) {
      throw new OrganizationInvariantError(
        'Caller cannot view organization members',
      );
    }

    const [members, invitations] = await Promise.all([
      this.membershipRepository.findByOrganizationId(query.orgId),
      this.invitationRepository
        ? this.invitationRepository.findByOrganizationId(query.orgId)
        : Promise.resolve([]),
    ]);

    const userIds = Array.from(new Set(members.map((m) => m.userId)));
    const users = await this.userQuery.getUsersByIds(userIds);
    const userMap = new Map<string, (typeof users)[number]>();
    const memberEmails = new Set<string>();
    for (const u of users) {
      if (u) {
        userMap.set(u.id, u);
        if (u.email) memberEmails.add(u.email.trim().toLowerCase());
      }
    }

    const memberRows: OrganizationMemberDTO[] = members.map((m) => {
      const u = userMap.get(m.userId);
      const fullName = u
        ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email
        : null;

      return {
        id: m.id.value,
        orgId: m.orgId.value,
        userId: m.userId,
        role: m.role,
        roleId: m.roleId?.value ?? null,
        subjects: m.subjects,
        status: m.status,
        joinedAt: m.joinedAt,
        updatedAt: m.updatedAt,
        fullName: fullName ?? null,
        firstName: u?.firstName ?? null,
        lastName: u?.lastName ?? null,
        email: u?.email ?? null,
        image: u?.image ?? null,
        avatarUrl: u?.image ?? null,
        isInvitation: false,
        invitationId: null,
        invitedAt: null,
        expiresAt: null,
        user: u
          ? {
              id: u.id,
              firstName: u.firstName,
              lastName: u.lastName,
              fullName: fullName || `${u.firstName} ${u.lastName}`.trim(),
              email: u.email,
              image: u.image,
              avatarUrl: u.image ?? null,
              status: u.status,
            }
          : null,
      };
    });

    // Keep latest unaccepted invitation per non-member email so re-invites don't duplicate rows.
    const latestInviteByEmail = new Map<string, (typeof invitations)[number]>();
    for (const inv of invitations) {
      if (inv.status === InvitationStatus.ACCEPTED) continue;
      const emailKey = inv.inviteeEmail.trim().toLowerCase();
      if (!emailKey || memberEmails.has(emailKey)) continue;
      const existing = latestInviteByEmail.get(emailKey);
      if (
        !existing ||
        inv.createdAt.getTime() >= existing.createdAt.getTime()
      ) {
        latestInviteByEmail.set(emailKey, inv);
      }
    }

    const pendingInvites = Array.from(latestInviteByEmail.values());
    const invitedUsers = await Promise.all(
      pendingInvites.map((inv) =>
        this.userQuery.getUserByEmail(inv.inviteeEmail).catch(() => null),
      ),
    );

    const nowMs = Date.now();
    const invitationRows: OrganizationMemberDTO[] = pendingInvites.map(
      (inv, idx) => {
        const matchedUser = invitedUsers[idx];
        const fullName = matchedUser
          ? [matchedUser.firstName, matchedUser.lastName]
              .filter(Boolean)
              .join(' ')
              .trim() || null
          : null;
        const effectiveStatus =
          inv.status === InvitationStatus.PENDING &&
          inv.expiresAt.getTime() <= nowMs
            ? InvitationStatus.EXPIRED
            : inv.status;

        return {
          id: inv.getId(),
          orgId: inv.orgId.value,
          userId: matchedUser?.id ?? '',
          role: inv.role,
          roleId: null,
          subjects: inv.subjects,
          status: effectiveStatus,
          joinedAt: inv.createdAt,
          updatedAt: inv.createdAt,
          fullName,
          firstName: matchedUser?.firstName ?? null,
          lastName: matchedUser?.lastName ?? null,
          email: inv.inviteeEmail,
          image: matchedUser?.image ?? null,
          avatarUrl: matchedUser?.image ?? null,
          isInvitation: true,
          invitationId: inv.getId(),
          invitedAt: inv.createdAt,
          expiresAt: inv.expiresAt,
          user: matchedUser
            ? {
                id: matchedUser.id,
                firstName: matchedUser.firstName,
                lastName: matchedUser.lastName,
                fullName: fullName || inv.inviteeEmail,
                email: matchedUser.email,
                image: matchedUser.image,
                avatarUrl: matchedUser.image ?? null,
                status: matchedUser.status,
              }
            : null,
        };
      },
    );

    return [...memberRows, ...invitationRows];
  }
}
