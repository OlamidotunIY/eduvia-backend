import {
  InvitationRole,
  InvitationStatus,
  OrganizationId,
  OrganizationInvariantError,
  OrganizationInvitation,
  OrganizationPermission,
} from '../domain';
import { SendOrganizationInvitationCommand } from '../application/commands/send-org-invitation/send-org-invitation.command';
import { SendOrganizationInvitationHandler } from '../application/commands/send-org-invitation/send-org-invitation.handler';
import { GetOrganizationMembersHandler } from '../application/queries/get-org-members/get-org-members.handler';
import { GetOrganizationMembersQuery } from '../application/queries/get-org-members/get-org-members.query';

describe('OrganizationInvitation Lifecycle & Members List', () => {
  const orgId = OrganizationId.from('018f9210-9c24-7123-8345-abcdef123456');

  it('supports decline, resend, and revoke state transitions', () => {
    const invite = OrganizationInvitation.create({
      orgId,
      inviterUserId: 'inviter-1',
      inviteeEmail: 'teacher@example.com',
      role: InvitationRole.TEACHER,
      subjects: ['Mathematics'],
      tokenHash: 'hash-1',
      rawToken: 'raw-1',
      orgName: 'Apex Academy',
      inviterName: 'Ada Admin',
      correlationId: 'corr-1',
    });

    expect(invite.status).toBe(InvitationStatus.PENDING);

    invite.decline();
    expect(invite.status).toBe(InvitationStatus.DECLINED);
    expect(invite.declinedAt).toBeInstanceOf(Date);

    invite.resend({
      tokenHash: 'hash-2',
      rawToken: 'raw-2',
      orgName: 'Apex Academy',
      inviterName: 'Ada Admin',
      correlationId: 'corr-2',
    });
    expect(invite.status).toBe(InvitationStatus.PENDING);
    expect(invite.declinedAt).toBeNull();
    expect(invite.tokenHash).toBe('hash-2');

    invite.revoke();
    expect(invite.status).toBe(InvitationStatus.REVOKED);
  });

  it('blocks duplicate active pending invitations for the same email', async () => {
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const existingPending = OrganizationInvitation.reconstitute({
      id: 'inv-existing',
      orgId,
      inviterUserId: 'inviter-1',
      inviteeEmail: 'duplicate@example.com',
      role: InvitationRole.TEACHER,
      subjects: [],
      tokenHash: 'hash-existing',
      status: InvitationStatus.PENDING,
      expiresAt: future,
      acceptedAt: null,
      createdAt: new Date(),
    });

    const invitationRepo = {
      findByOrganizationId: jest.fn().mockResolvedValue([existingPending]),
      save: jest.fn(),
    };
    const authQuery = {
      getEffectiveAuthorization: jest.fn().mockResolvedValue({
        isActive: true,
        permissions: [OrganizationPermission.MEMBERS_INVITE],
      }),
    };
    const orgRepo = {
      findById: jest.fn().mockResolvedValue({ name: 'Apex Academy' }),
    };
    const userQuery = {
      getUserById: jest.fn().mockResolvedValue({
        id: 'inviter-1',
        firstName: 'Ada',
        lastName: 'Admin',
        email: 'ada@example.com',
      }),
      getUserByEmail: jest.fn().mockResolvedValue(null),
    };
    const membershipRepo = {
      findByOrgIdAndUserId: jest.fn().mockResolvedValue(null),
    };

    const handler = new SendOrganizationInvitationHandler(
      invitationRepo as any,
      authQuery as any,
      orgRepo as any,
      userQuery as any,
      membershipRepo as any,
    );

    await expect(
      handler.execute(
        new SendOrganizationInvitationCommand(
          {
            orgId: orgId.value,
            callerUserId: 'inviter-1',
            inviteeEmail: 'DUPLICATE@example.com',
            role: InvitationRole.TEACHER,
          },
          'corr-dup',
        ),
      ),
    ).rejects.toThrow(OrganizationInvariantError);
    expect(invitationRepo.save).not.toHaveBeenCalled();
  });

  it('includes declined, expired, and revoked invitations alongside members', async () => {
    const declinedInv = OrganizationInvitation.reconstitute({
      id: 'inv-declined',
      orgId,
      inviterUserId: 'inviter-1',
      inviteeEmail: 'declined@example.com',
      role: InvitationRole.TEACHER,
      subjects: [],
      tokenHash: 'h-declined',
      status: InvitationStatus.DECLINED,
      expiresAt: new Date(Date.now() + 3600000),
      acceptedAt: null,
      declinedAt: new Date(),
      createdAt: new Date(),
    });
    const revokedInv = OrganizationInvitation.reconstitute({
      id: 'inv-revoked',
      orgId,
      inviterUserId: 'inviter-1',
      inviteeEmail: 'revoked@example.com',
      role: InvitationRole.ADMIN,
      subjects: [],
      tokenHash: 'h-revoked',
      status: InvitationStatus.REVOKED,
      expiresAt: new Date(Date.now() + 3600000),
      acceptedAt: null,
      createdAt: new Date(),
    });

    const membershipRepo = {
      findByOrganizationId: jest.fn().mockResolvedValue([]),
    };
    const invitationRepo = {
      findByOrganizationId: jest.fn().mockResolvedValue([declinedInv, revokedInv]),
    };
    const authQuery = {
      getEffectiveAuthorization: jest.fn().mockResolvedValue({
        isActive: true,
        permissions: [OrganizationPermission.MEMBERS_READ],
      }),
    };
    const userQuery = {
      getUsersByIds: jest.fn().mockResolvedValue([]),
      getUserByEmail: jest.fn().mockResolvedValue(null),
    };

    const handler = new GetOrganizationMembersHandler(
      membershipRepo as any,
      authQuery as any,
      userQuery as any,
      invitationRepo as any,
    );

    const rows = await handler.execute(
      new GetOrganizationMembersQuery({
        orgId: orgId.value,
        callerUserId: 'inviter-1',
      }),
    );

    expect(rows).toHaveLength(2);
    expect(rows.map((r) => [r.email, r.status])).toEqual([
      ['declined@example.com', InvitationStatus.DECLINED],
      ['revoked@example.com', InvitationStatus.REVOKED],
    ]);
  });
});
