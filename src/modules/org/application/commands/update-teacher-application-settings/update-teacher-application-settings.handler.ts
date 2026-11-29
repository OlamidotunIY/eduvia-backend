import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { IOrganizationAuthorizationQueryPort, PrismaService } from '@modules/shared';
import {
  IOrganizationRepository,
  Organization,
  OrganizationId,
  OrganizationInvariantError,
  OrganizationNotFound,
  OrganizationPermission,
  OrganizationSubjectId,
} from '../../../domain';
import {
  MarketplaceSetupStatusResult,
  UpdateTeacherApplicationSettingsCommand,
  UpdateTeacherApplicationSettingsResult,
} from './update-teacher-application-settings.command';

export function buildMarketplaceSetupStatus(params: {
  org: Organization;
  activePlansCount: number;
  activeSubjectsCount: number;
}): MarketplaceSetupStatusResult {
  const hasName = params.org.name.trim().length >= 2;
  const hasDescription = (params.org.description ?? '').trim().length >= 20;
  const hasCoverImage = Boolean((params.org.coverImageUrl ?? '').trim());
  const hiringSubjectsCount = params.org.acceptingTeachersFor.length;
  const readyForStudentEnrollment =
    hasName &&
    hasDescription &&
    hasCoverImage &&
    params.activePlansCount >= 1;
  const readyForTeacherHiring =
    readyForStudentEnrollment && hiringSubjectsCount >= 1;

  return {
    hasName,
    hasDescription,
    hasCoverImage,
    activePlansCount: params.activePlansCount,
    activeSubjectsCount: params.activeSubjectsCount,
    hiringSubjectsCount,
    readyForStudentEnrollment,
    readyForTeacherHiring,
  };
}

@CommandHandler(UpdateTeacherApplicationSettingsCommand)
export class UpdateTeacherApplicationSettingsHandler
  implements
    ICommandHandler<
      UpdateTeacherApplicationSettingsCommand,
      UpdateTeacherApplicationSettingsResult
    >
{
  constructor(
    private readonly organizationRepository: IOrganizationRepository,
    private readonly authorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async execute(
    command: UpdateTeacherApplicationSettingsCommand,
  ): Promise<UpdateTeacherApplicationSettingsResult> {
    const { payload } = command;
    const authorization = await this.authorizationQuery.getEffectiveAuthorization(
      payload.orgId,
      payload.callerUserId,
    );

    const canManage =
      authorization?.isActive &&
      (authorization.permissions.includes(OrganizationPermission.APPLICATIONS_REVIEW) ||
        authorization.permissions.includes(
          OrganizationPermission.ORGANIZATION_MARKETPLACE_MANAGE,
        ));
    if (!canManage) {
      throw new OrganizationInvariantError(
        'Caller cannot update teacher application settings',
      );
    }

    const organization = await this.organizationRepository.findById(
      OrganizationId.from(payload.orgId),
    );
    if (!organization) {
      throw new OrganizationNotFound('Organization not found');
    }

    const [activePlansCount, activeSubjects] = this.prisma
      ? await Promise.all([
          this.prisma.subscriptionPlan.count({
            where: { orgId: payload.orgId, isActive: true },
          }),
          this.prisma.organizationSubject.findMany({
            where: { orgId: payload.orgId, isActive: true },
            select: { id: true },
          }),
        ])
      : [0, []];

    if (payload.acceptingTeachersFor !== undefined) {
      const activeIds = new Set(activeSubjects.map((s) => s.id));
      const uniqueNormalized = Array.from(
        new Set(payload.acceptingTeachersFor.map((id) => id.trim()).filter(Boolean)),
      );
      const validIds =
        activeSubjects.length > 0
          ? uniqueNormalized.filter((id) => activeIds.has(id))
          : uniqueNormalized;

      organization.setAcceptingTeachersFor(
        validIds.map((id) => OrganizationSubjectId.from(id)),
      );

      // Pause teacher applications automatically if hiring subjects list is cleared
      if (validIds.length === 0 && organization.acceptingTeachers) {
        organization.closeTeacherApplications();
      }
    }

    const setupStatus = buildMarketplaceSetupStatus({
      org: organization,
      activePlansCount,
      activeSubjectsCount: activeSubjects.length,
    });

    const wantsEnrollmentListing =
      payload.marketplaceListed === true || payload.acceptingTeachers === true;

    if (wantsEnrollmentListing && !setupStatus.readyForStudentEnrollment) {
      const missing: string[] = [];
      if (!setupStatus.hasName) missing.push('academy name');
      if (!setupStatus.hasDescription)
        missing.push('academy description (at least 20 characters)');
      if (!setupStatus.hasCoverImage)
        missing.push('academy showcase image');
      if (setupStatus.activePlansCount < 1)
        missing.push('at least one active tuition plan');

      throw new OrganizationInvariantError(
        `Complete the Marketplace enrollment setup before publishing: missing ${missing.join(', ')}.`,
      );
    }

    if (payload.marketplaceListed === true && !organization.marketplaceListed) {
      organization.listOnMarketPlace(payload.correlationId);
    } else if (payload.marketplaceListed === false && organization.marketplaceListed) {
      organization.delistFromMarket();
      if (organization.acceptingTeachers) {
        organization.closeTeacherApplications();
      }
    }

    if (payload.acceptingTeachers === true) {
      if (!organization.marketplaceListed) {
        organization.listOnMarketPlace(payload.correlationId);
      }
      if (organization.acceptingTeachersFor.length === 0) {
        throw new OrganizationInvariantError(
          'Select at least one subject your academy is hiring teachers for before opening teacher applications.',
        );
      }
      organization.openForTeacherApplication();
    } else if (payload.acceptingTeachers === false) {
      organization.closeTeacherApplications();
    }

    await this.organizationRepository.save(organization);

    const finalSetupStatus = buildMarketplaceSetupStatus({
      org: organization,
      activePlansCount,
      activeSubjectsCount: activeSubjects.length,
    });

    return {
      organizationId: organization.getId(),
      acceptingTeachers: organization.acceptingTeachers,
      marketplaceListed: organization.marketplaceListed,
      acceptingTeachersFor: organization.acceptingTeachersFor.map((id) =>
        id.toString(),
      ),
      setupStatus: finalSetupStatus,
    };
  }
}
