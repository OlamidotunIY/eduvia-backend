import { Injectable, Optional } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '@modules/shared';

export type InviteKind = 'organization' | 'parent';
export type ResolvedInvitedUserType = 'teacher' | 'parent';

@Injectable()
export class InviteRoleResolverService {
  constructor(
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async resolveInvitedUserType(
    inviteToken?: string,
    inviteKind?: InviteKind,
  ): Promise<ResolvedInvitedUserType | null> {
    const rawToken = inviteToken?.trim();
    if (!rawToken || !this.prisma) {
      return null;
    }

    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const now = new Date();

    if (inviteKind !== 'parent') {
      const orgInvite = await this.prisma.organizationInvitation.findUnique({
        where: { tokenHash },
        select: { role: true, status: true, expiresAt: true },
      });
      if (
        orgInvite &&
        orgInvite.status === 'pending' &&
        orgInvite.expiresAt > now
      ) {
        return orgInvite.role === 'parent' ? 'parent' : 'teacher';
      }
    }

    if (inviteKind !== 'organization') {
      const parentInvite =
        await this.prisma.parentEnrollmentInvitation.findUnique({
          where: { tokenHash },
          select: { status: true, expiresAt: true },
        });
      if (
        parentInvite &&
        parentInvite.status === 'pending' &&
        parentInvite.expiresAt > now
      ) {
        return 'parent';
      }
    }

    return null;
  }
}
