import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IUserQueryPort } from '@modules/shared';
import * as crypto from 'crypto';
import { GetOrganizationInvitationPreviewQuery } from './get-org-invitation-preview.query';
import { OrganizationInvitationPreviewDTO } from './get-org-invitation-preview.dto';
import {
  IOrganizationInvitationRepository,
  IOrganizationRepository,
  IOrganizationSubjectRepository,
} from '../../../domain/repository';
import { InvitationStatus } from '../../../domain';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

@Injectable()
@QueryHandler(GetOrganizationInvitationPreviewQuery)
export class GetOrganizationInvitationPreviewHandler
  implements
    IQueryHandler<
      GetOrganizationInvitationPreviewQuery,
      OrganizationInvitationPreviewDTO
    >
{
  constructor(
    private readonly invitationRepository: IOrganizationInvitationRepository,
    private readonly organizationRepository: IOrganizationRepository,
    @Optional()
    private readonly subjectRepository?: IOrganizationSubjectRepository,
    @Optional()
    private readonly userQuery?: IUserQueryPort,
  ) {}

  async execute(
    query: GetOrganizationInvitationPreviewQuery,
  ): Promise<OrganizationInvitationPreviewDTO> {
    const tokenHash = crypto
      .createHash('sha256')
      .update(query.rawToken.trim())
      .digest('hex');

    const invitation =
      await this.invitationRepository.findByTokenHash(tokenHash);
    if (!invitation) {
      throw new NotFoundException('Organization invitation not found');
    }

    let status = invitation.status;
    if (
      status === InvitationStatus.PENDING &&
      invitation.expiresAt.getTime() <= Date.now()
    ) {
      invitation.expire();
      await this.invitationRepository.save(invitation);
      status = invitation.status;
    }

    const [org, orgSubjects, existingUser, inviter] = await Promise.all([
      this.organizationRepository.findById(invitation.orgId),
      this.subjectRepository
        ? this.subjectRepository
            .findByOrganizationId(invitation.orgId)
            .catch(() => [])
        : Promise.resolve([]),
      this.userQuery
        ? this.userQuery
            .getUserByEmail(invitation.inviteeEmail)
            .catch(() => null)
        : Promise.resolve(null),
      this.userQuery
        ? this.userQuery
            .getUserById(invitation.inviterUserId)
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const subjectNameMap = new Map(
      orgSubjects.map((s) => [s.getId(), s.name]),
    );
    const resolvedSubjects = invitation.subjects.map(
      (idOrName) => subjectNameMap.get(idOrName) ?? idOrName,
    );
    const inviterName = inviter
      ? [inviter.firstName, inviter.lastName].filter(Boolean).join(' ').trim() ||
        inviter.email
      : null;

    return {
      id: invitation.getId(),
      status,
      expiresAt: invitation.expiresAt,
      inviteeEmail: invitation.inviteeEmail,
      inviteeEmailMasked: maskEmail(invitation.inviteeEmail),
      role: invitation.role,
      subjects: resolvedSubjects,
      accountExists: Boolean(existingUser),
      organization: {
        id: org.getId(),
        name: org.name,
        slug: org.slug ?? null,
        logoUrl: org.logoUrl ?? null,
      },
      inviterName,
    };
  }
}
