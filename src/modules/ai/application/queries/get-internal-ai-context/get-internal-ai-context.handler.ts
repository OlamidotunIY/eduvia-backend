import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { ForbiddenException, NotFoundException, Optional } from '@nestjs/common';
import {
  IOrganizationQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import {
  AiConversationNotFoundError,
  filterUiNavigationCatalog,
  IAiActionProposalRepository,
  IAiConversationRepository,
  IAiTeacherPreferenceRepository,
} from '../../../domain';
import { InternalAiContextDto } from '../dto';
import { GetInternalAiContextQuery } from './get-internal-ai-context.query';

@QueryHandler(GetInternalAiContextQuery)
export class GetInternalAiContextHandler
  implements IQueryHandler<GetInternalAiContextQuery, InternalAiContextDto>
{
  constructor(
    private readonly userQueryPort: IUserQueryPort,
    private readonly orgQueryPort: IOrganizationQueryPort,
    private readonly conversationRepository: IAiConversationRepository,
    private readonly preferenceRepository: IAiTeacherPreferenceRepository,
    @Optional()
    private readonly proposalRepository?: IAiActionProposalRepository,
  ) {}

  public async execute(
    query: GetInternalAiContextQuery,
  ): Promise<InternalAiContextDto> {
    const [
      teacher,
      organization,
      membership,
      conversation,
      preference,
      pendingProposals,
    ] = await Promise.all([
      this.userQueryPort.getUserById(query.teacherId),
      this.orgQueryPort.getOrganizationById(query.orgId),
      this.orgQueryPort.getMembership(query.orgId, query.teacherId),
      this.conversationRepository.findByIdWithMessages(query.conversationId, 20),
      this.preferenceRepository.findByOrgAndTeacher(query.orgId, query.teacherId),
      this.proposalRepository
        ? this.proposalRepository.findPendingByTeacherAndOrg(
            query.orgId,
            query.teacherId,
            10,
          )
        : Promise.resolve([]),
    ]);

    if (!teacher) {
      throw new NotFoundException(`Teacher '${query.teacherId}' not found.`);
    }
    if (!organization) {
      throw new NotFoundException(`Organization '${query.orgId}' not found.`);
    }
    if (!conversation) {
      throw new AiConversationNotFoundError(query.conversationId);
    }
    if (!conversation.isOwnedBy(query.orgId, query.teacherId)) {
      throw new ForbiddenException(
        'Conversation does not belong to the authenticated teacher and organization.',
      );
    }

    const subjects = query.includeWorkspaceSummary
      ? await this.orgQueryPort.getOrganizationSubjects(query.orgId, true)
      : [];

    return {
      teacher: {
        id: teacher.id,
        firstName: teacher.firstName,
        lastName: teacher.lastName,
        email: teacher.email,
        timezone: teacher.timezone,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        country: organization.country,
        status: organization.status,
        billingTier: query.billingTier,
      },
      membership: membership
        ? {
            role: membership.role,
            subjects: membership.subjects,
          }
        : null,
      permissions: query.permissions,
      preferences: preference
        ? {
            tone: preference.tone,
            voiceEnabled: preference.voiceEnabled,
            customNotes: preference.customNotes,
          }
        : {
            tone: 'warm',
            voiceEnabled: false,
            customNotes: null,
          },
      conversation: {
        id: conversation.id.unpack(),
        title: conversation.title,
        status: conversation.status,
        summary: conversation.summary,
      },
      recentMessages: conversation.messages.slice(-6).map((msg) => ({
        role: msg.role,
        content:
          msg.content.length > 300
            ? `${msg.content.slice(0, 299)}…`
            : msg.content,
        inputMode: msg.inputMode,
        createdAt: msg.createdAt.toISOString(),
      })),
      workspaceSummary: {
        subjects: subjects.slice(0, 15).map((s) => ({ id: s.id, name: s.name })),
        totalSubjects: subjects.length,
      },
      pendingProposals: pendingProposals.map((p) => ({
        proposalId: p.id.unpack(),
        toolName: p.toolName,
        humanSummary: p.humanSummary,
        riskLevel: p.riskLevel,
        expiresAt: p.expiresAt.toISOString(),
      })),
      navigationCatalog: filterUiNavigationCatalog(query.permissions).map(
        (view) => ({
          viewId: view.viewId,
          label: view.label,
          routeTemplate: view.routeTemplate,
          entityParams: view.entityParams,
        }),
      ),
    };
  }
}
