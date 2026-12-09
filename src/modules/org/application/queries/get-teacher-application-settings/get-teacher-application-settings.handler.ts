import { Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort, PrismaService } from '@modules/shared';
import {
  IOrganizationRepository,
  OrganizationId,
  OrganizationInvariantError,
  OrganizationNotFound,
  OrganizationPermission,
} from '../../../domain';
import { buildMarketplaceSetupStatus } from '../../commands/update-teacher-application-settings/update-teacher-application-settings.handler';
import {
  GetTeacherApplicationSettingsQuery,
  TeacherApplicationSettingsResult,
} from './get-teacher-application-settings.query';

@QueryHandler(GetTeacherApplicationSettingsQuery)
export class GetTeacherApplicationSettingsHandler
  implements
    IQueryHandler<GetTeacherApplicationSettingsQuery, TeacherApplicationSettingsResult>
{
  constructor(
    private readonly organizationRepository: IOrganizationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    query: GetTeacherApplicationSettingsQuery,
  ): Promise<TeacherApplicationSettingsResult> {
    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      query.orgId,
      query.callerUserId,
    );

    const canView =
      authorization?.isActive &&
      (authorization.permissions.includes(OrganizationPermission.APPLICATIONS_READ) ||
        authorization.permissions.includes(
          OrganizationPermission.ORGANIZATION_MARKETPLACE_MANAGE,
        ) ||
        authorization.permissions.includes(
          OrganizationPermission.ORGANIZATION_UPDATE,
        ));

    if (!canView) {
      throw new OrganizationInvariantError(
        'Caller cannot view teacher application settings',
      );
    }

    const organization = await this.organizationRepository.findById(
      OrganizationId.from(query.orgId),
    );
    if (!organization) {
      throw new OrganizationNotFound('Organization not found');
    }

    const [activePlansCount, activeSubjectsCount] = this.prisma
      ? await Promise.all([
          this.prisma.subscriptionPlan.count({
            where: { orgId: query.orgId, isActive: true },
          }),
          this.prisma.organizationSubject.count({
            where: { orgId: query.orgId, isActive: true },
          }),
        ])
      : [0, 0];

    const setupStatus = buildMarketplaceSetupStatus({
      org: organization,
      activePlansCount,
      activeSubjectsCount,
    });

    return {
      organizationId: organization.getId(),
      acceptingTeachers: organization.acceptingTeachers,
      marketplaceListed: organization.marketplaceListed,
      acceptingTeachersFor: organization.acceptingTeachersFor.map((id) =>
        id.toString(),
      ),
      setupStatus,
    };
  }
}
