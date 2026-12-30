import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { FirebaseStorageService } from '@modules/shared';
import { TeacherPortfolioService } from '../../../user/presentation/services';
import {
  ApproveApplicationDTO,
  ChangeMemberRoleDTO,
  CreateOrganizationRoleDTO,
  CreateOrganizationDTO,
  CreateSubjectDTO,
  ReceiveTeacherApplicationDTO,
  RejectApplicationDTO,
  RequestShowcaseUploadUrlDTO,
  SendInvitationDTO,
  ShowcaseUploadUrlResponseDTO,
  SupportedCountryDTO,
  UpdateOrganizationDTO,
  UpdateOrganizationSettingsDTO,
  UpdatePolicyDTO,
  UpdateSubjectDTO,
  UpdateOrganizationRoleDTO,
  UpdateTeacherApplicationSettingsDTO,
} from '../dto';
import {
  AcceptOrganizationInvitationByTokenCommand,
  AssignOrganizationRoleCommand,
  ApproveTeacherApplicationCommand,
  ChangeMemberRoleCommand,
  CreateOrganizationCommand,
  CreateOrganizationSubjectCommand,
  CreateOrganizationRoleCommand,
  DeclineOrganizationInvitationCommand,
  DelistOrganizationFromMarketplaceCommand,
  ListOrganizationOnMarketplaceCommand,
  ReceiveTeacherApplicationCommand,
  ProvisionDefaultOrganizationRolesCommand,
  RejectTeacherApplicationCommand,
  ResendOrganizationInvitationCommand,
  RevokeOrganizationInvitationCommand,
  SendOrganizationInvitationCommand,
  SuspendMemberCommand,
  SelectActiveOrganizationCommand,
  UpdateOrganizationPolicyCommand,
  UpdateOrganizationSettingsCommand,
  UpdateOrganizationProfileCommand,
  UpdateOrganizationSubjectCommand,
  UpdateOrganizationRoleCommand,
  UpdateTeacherApplicationSettingsCommand,
} from '../../application/commands';
import {
  GetMarketplaceOrganizationDetailQuery,
  GetMyTeacherApplicationsQuery,
  GetOrganizationBySlugQuery,
  GetOrganizationInvitationPreviewQuery,
  GetOrganizationMembersQuery,
  GetOrganizationRolesQuery,
  GetOrganizationPermissionsQuery,
  GetOrganizationPolicyQuery,
  GetOrganizationSettingsQuery,
  GetOrganizationSubjectsQuery,
  GetTeacherApplicationsQuery,
  GetTeacherApplicationSettingsQuery,
  ListMarketplaceOrganizationsQuery,
} from '../../application/queries';
import { ApplicationStatus } from '../../domain';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @Optional()
    private readonly teacherPortfolioService?: TeacherPortfolioService,
    @Optional()
    private readonly firebaseStorage?: FirebaseStorageService,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async createOrganization(
    dto: CreateOrganizationDTO,
    ownerId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new CreateOrganizationCommand({
        ownerId,
        name: dto.name,
        slug: dto.slug,
        description: dto.description,
        contactEmail: dto.contactEmail,
        country: dto.country,
        timezone: dto.timezone,
        logoUrl: dto.logoUrl,
        websiteUrl: dto.websiteUrl,
        marketplaceListed: dto.marketplaceListed,
        acceptingTeachers: dto.acceptingTeachers,
        correlationId,
      }),
    );
  }

  async selectActiveOrganization(
    userId: string,
    organizationId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(new SelectActiveOrganizationCommand({
      userId,
      organizationId,
      correlationId,
    }));
  }

  async getOrganizationBySlug(slug: string) {
    return this.queryBus.execute(new GetOrganizationBySlugQuery(slug));
  }

  async listMarketplaceOrganizations(country?: string) {
    return this.queryBus.execute(new ListMarketplaceOrganizationsQuery(country));
  }

  async getMarketplaceOrganizationDetail(slugOrId: string) {
    return this.queryBus.execute(new GetMarketplaceOrganizationDetailQuery(slugOrId));
  }

  async getMyTeacherApplications(applicantUserId: string) {
    return this.queryBus.execute(new GetMyTeacherApplicationsQuery(applicantUserId));
  }

  async listMarketplaceOrganizationSubjects(orgId: string) {
    return this.queryBus.execute(new GetOrganizationSubjectsQuery(orgId, true));
  }

  async getMarketplaceTeacherProfile(userId: string) {
    if (!this.teacherPortfolioService) {
      throw new NotFoundException('Educator profile service is unavailable');
    }
    return this.teacherPortfolioService.getPublicTeacherProfile(userId);
  }

  async updateProfile(
    orgId: string,
    callerUserId: string,
    dto: UpdateOrganizationDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new UpdateOrganizationProfileCommand({
        orgId,
        callerUserId,
        name: dto.name,
        description: dto.description,
        logoUrl: dto.logoUrl,
        coverImageUrl: dto.coverImageUrl,
        marketplaceFaqs: dto.marketplaceFaqs,
        websiteUrl: dto.websiteUrl,
        contactEmail: dto.contactEmail,
        publicContactEmail: dto.publicContactEmail,
        contactPhone: dto.contactPhone,
        country: dto.country,
        supportedCountries: dto.supportedCountries,
        timezone: dto.timezone,
        correlationId,
      }),
    );
  }

  async listOnMarketplace(
    orgId: string,
    callerUserId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new ListOrganizationOnMarketplaceCommand({
        orgId,
        callerUserId,
        correlationId,
      }),
    );
  }

  async delistFromMarketplace(
    orgId: string,
    callerUserId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new DelistOrganizationFromMarketplaceCommand({
        orgId,
        callerUserId,
        correlationId,
      }),
    );
  }

  async getPolicy(orgId: string) {
    return this.queryBus.execute(new GetOrganizationPolicyQuery(orgId));
  }

  async updatePolicy(
    orgId: string,
    callerUserId: string,
    dto: UpdatePolicyDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new UpdateOrganizationPolicyCommand({
        orgId,
        callerUserId,
        minimumBookingNoticeHours: dto.minimumBookingNoticeHours,
        cancellationWindowHours: dto.cancellationWindowHours,
        noShowWaitMinutes: dto.noShowWaitMinutes,
        autoRescheduleOnNoShow: dto.autoRescheduleOnNoShow,
        lessonPlanRequired: dto.lessonPlanRequired,
        reportRequiredWithinHours: dto.reportRequiredWithinHours,
        correlationId,
      }),
    );
  }

  async getSettings(orgId: string) {
    return this.queryBus.execute(new GetOrganizationSettingsQuery(orgId));
  }

  async updateSettings(
    orgId: string,
    callerUserId: string,
    dto: UpdateOrganizationSettingsDTO,
  ) {
    return this.commandBus.execute(
      new UpdateOrganizationSettingsCommand({
        orgId,
        callerUserId,
        defaultLessonDurationMins: dto.defaultLessonDurationMins,
        lessonBufferMins: dto.lessonBufferMins,
        aiLessonNoteDrafting: dto.aiLessonNoteDrafting,
        autoRecordLiveLessons: dto.autoRecordLiveLessons,
        instantStudentBooking: dto.instantStudentBooking,
      }),
    );
  }

  async createSubject(
    orgId: string,
    callerUserId: string,
    dto: CreateSubjectDTO,
  ) {
    return this.commandBus.execute(
      new CreateOrganizationSubjectCommand({
        orgId,
        callerUserId,
        name: dto.name,
        platformSubjectId: dto.platformSubjectId,
        description: dto.description,
      }),
    );
  }

  async updateSubject(
    orgId: string,
    subjectId: string,
    _callerUserId: string,
    dto: UpdateSubjectDTO,
  ) {
    return this.commandBus.execute(
      new UpdateOrganizationSubjectCommand({
        orgId,
        subjectId,
        name: dto.name,
        platformSubjectId: dto.platformSubjectId,
        description: dto.description,
        isActive: dto.isActive,
      }),
    );
  }

  async getSubjects(orgId: string, activeOnly?: boolean) {
    return this.queryBus.execute(
      new GetOrganizationSubjectsQuery(orgId, activeOnly),
    );
  }

  async applyToOrganization(
    organizationId: string,
    userId: string,
    dto: ReceiveTeacherApplicationDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new ReceiveTeacherApplicationCommand({
        orgId: organizationId,
        applicantUserId: userId,
        appliedSubjects: dto.appliedSubjects ?? [],
        coverLetter: dto.coverLetter,
        qualifications: dto.qualifications,
        correlationId,
      }),
    );
  }

  async getApplications(
    orgId: string,
    callerUserId: string,
    status?: ApplicationStatus,
  ) {
    return this.queryBus.execute(
      new GetTeacherApplicationsQuery(orgId, callerUserId, status),
    );
  }

  async getApplicationSettings(orgId: string, callerUserId: string) {
    return this.queryBus.execute(
      new GetTeacherApplicationSettingsQuery(orgId, callerUserId),
    );
  }

  async updateApplicationSettings(
    orgId: string,
    callerUserId: string,
    dto: UpdateTeacherApplicationSettingsDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new UpdateTeacherApplicationSettingsCommand({
        orgId,
        callerUserId,
        acceptingTeachers: dto.acceptingTeachers,
        marketplaceListed: dto.marketplaceListed,
        acceptingTeachersFor: dto.acceptingTeachersFor,
        correlationId,
      }),
    );
  }

  async approveApplication(
    orgId: string,
    applicationId: string,
    callerUserId: string,
    dto: ApproveApplicationDTO | undefined,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new ApproveTeacherApplicationCommand({
        applicationId,
        orgId,
        reviewerUserId: callerUserId,
        correlationId,
        approvedSubjects: dto?.approvedSubjects,
        role: dto?.role,
        roleId: dto?.roleId,
      }),
    );
  }

  async rejectApplication(
    orgId: string,
    applicationId: string,
    callerUserId: string,
    dto: RejectApplicationDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new RejectTeacherApplicationCommand({
        applicationId,
        orgId,
        reviewerUserId: callerUserId,
        reason: dto.reason ?? null,
        correlationId,
      }),
    );
  }

  async sendInvitation(
    orgId: string,
    callerUserId: string,
    dto: SendInvitationDTO,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new SendOrganizationInvitationCommand({
        orgId,
        callerUserId,
        inviteeEmail: dto.inviteeEmail,
        role: dto.role,
        subjects: dto.subjects,
        correlationId,
      }),
    );
  }

  async acceptInvitation(
    rawToken: string,
    userId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new AcceptOrganizationInvitationByTokenCommand({
        rawToken,
        acceptedByUserId: userId,
        correlationId,
      }),
    );
  }

  async getInvitationPreview(rawToken: string) {
    return this.queryBus.execute(
      new GetOrganizationInvitationPreviewQuery(rawToken),
    );
  }

  async declineInvitation(rawToken: string) {
    return this.commandBus.execute(
      new DeclineOrganizationInvitationCommand({ rawToken }),
    );
  }

  async resendInvitation(
    orgId: string,
    invitationId: string,
    callerUserId: string,
    correlationId: string,
  ) {
    return this.commandBus.execute(
      new ResendOrganizationInvitationCommand({
        orgId,
        invitationId,
        callerUserId,
        correlationId,
      }),
    );
  }

  async revokeInvitation(
    orgId: string,
    invitationId: string,
    callerUserId: string,
  ) {
    return this.commandBus.execute(
      new RevokeOrganizationInvitationCommand({
        orgId,
        invitationId,
        callerUserId,
      }),
    );
  }

  async getMembers(orgId: string, callerUserId: string) {
    return this.queryBus.execute(
      new GetOrganizationMembersQuery(orgId, callerUserId),
    );
  }

  async listOrganizationStudents(organizationId: string) {
    if (!this.prisma) return [];
    const [parentLinks, orgSubscriptions, orgEnrollments, acceptedInvites] =
      await Promise.all([
        this.prisma.parentOrganizationLink.findMany({
          where: { orgId: organizationId, status: 'active' },
          select: { parentProfileId: true },
        }),
        this.prisma.parentSubscription.findMany({
          where: { orgId: organizationId },
          select: { studentId: true },
        }),
        this.prisma.studentEnrollment.findMany({
          where: { orgId: organizationId, status: 'active' },
          select: { studentId: true, classroomId: true },
        }),
        this.prisma.parentEnrollmentInvitation.findMany({
          where: {
            orgId: organizationId,
            status: 'accepted',
            enrolledStudentId: { not: null },
          },
          select: { enrolledStudentId: true },
        }),
      ]);

    const studentIds = new Set<string>();
    const parentProfileIds = parentLinks.map((l) => l.parentProfileId);
    if (parentProfileIds.length > 0) {
      const children = await this.prisma.studentProfile.findMany({
        where: { parentId: { in: parentProfileIds } },
        select: { id: true },
      });
      for (const c of children) studentIds.add(c.id);
    }
    for (const s of orgSubscriptions) studentIds.add(s.studentId);
    for (const e of orgEnrollments) studentIds.add(e.studentId);
    for (const inv of acceptedInvites) {
      if (inv.enrolledStudentId) studentIds.add(inv.enrolledStudentId);
    }
    if (studentIds.size === 0) return [];

    const idList = Array.from(studentIds);
    const [users, profiles] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: idList }, userType: 'student' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
          status: true,
          createdAt: true,
        },
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      }),
      this.prisma.studentProfile.findMany({
        where: { id: { in: idList } },
        select: { id: true, parentId: true, gradeLevel: true, countryCode: true },
      }),
    ]);

    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const classroomCounts = new Map<string, number>();
    for (const e of orgEnrollments) {
      classroomCounts.set(e.studentId, (classroomCounts.get(e.studentId) ?? 0) + 1);
    }

    const pIds = Array.from(new Set(profiles.map((p) => p.parentId)));
    const parentProfiles =
      pIds.length > 0
        ? await this.prisma.parentProfile.findMany({
            where: { id: { in: pIds } },
            select: { id: true, userId: true },
          })
        : [];
    const parentUserIds = parentProfiles.map((p) => p.userId);
    const parentUsers =
      parentUserIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: parentUserIds } },
            select: { id: true, firstName: true, lastName: true, email: true },
          })
        : [];
    const parentUserByProfileId = new Map<string, { name: string; email: string }>();
    const pUserMap = new Map(parentUsers.map((u) => [u.id, u]));
    for (const pp of parentProfiles) {
      const u = pUserMap.get(pp.userId);
      if (u) {
        parentUserByProfileId.set(pp.id, {
          name: `${u.firstName} ${u.lastName}`.trim(),
          email: u.email,
        });
      }
    }

    return users.map((u) => {
      const prof = profileMap.get(u.id);
      const parent = prof ? parentUserByProfileId.get(prof.parentId) : undefined;
      return {
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        image: u.image,
        status: u.status,
        gradeLevel: prof?.gradeLevel ?? null,
        countryCode: prof?.countryCode ?? null,
        parentName: parent?.name ?? null,
        parentEmail: parent?.email ?? null,
        classroomCount: classroomCounts.get(u.id) ?? 0,
        createdAt: u.createdAt,
      };
    });
  }

  async getRoles(orgId: string, callerUserId: string) {
    return this.queryBus.execute(
      new GetOrganizationRolesQuery(orgId, callerUserId),
    );
  }

  async getPermissions(orgId: string, callerUserId: string) {
    return this.queryBus.execute(
      new GetOrganizationPermissionsQuery(orgId, callerUserId),
    );
  }

  async provisionRoles(orgId: string, correlationId: string) {
    return this.commandBus.execute(
      new ProvisionDefaultOrganizationRolesCommand({ orgId, correlationId }),
    );
  }

  async createRole(
    orgId: string,
    callerUserId: string,
    dto: CreateOrganizationRoleDTO,
  ) {
    return this.commandBus.execute(
      new CreateOrganizationRoleCommand({
        orgId,
        callerUserId,
        name: dto.name,
        description: dto.description ?? null,
        permissions: dto.permissions,
      }),
    );
  }

  async updateRole(
    orgId: string,
    roleId: string,
    callerUserId: string,
    dto: UpdateOrganizationRoleDTO,
  ) {
    return this.commandBus.execute(
      new UpdateOrganizationRoleCommand({
        orgId,
        roleId,
        callerUserId,
        name: dto.name,
        description: dto.description ?? null,
        permissions: dto.permissions,
      }),
    );
  }

  async changeMemberRole(
    orgId: string,
    callerUserId: string,
    targetUserId: string,
    dto: ChangeMemberRoleDTO,
  ) {
    if (dto.roleId) {
      return this.commandBus.execute(
        new AssignOrganizationRoleCommand({
          orgId,
          callerUserId,
          targetUserId,
          roleId: dto.roleId,
        }),
      );
    }
    if (!dto.role) {
      throw new Error('A role or roleId is required');
    }
    return this.commandBus.execute(
      new ChangeMemberRoleCommand({
        orgId,
        callerUserId,
        targetUserId,
        newRole: dto.role,
      }),
    );
  }

  async suspendMember(
    orgId: string,
    callerUserId: string,
    targetUserId: string,
  ) {
    return this.commandBus.execute(
      new SuspendMemberCommand({
        orgId,
        callerUserId,
        targetUserId,
      }),
    );
  }

  getSupportedCountries(): SupportedCountryDTO[] {
    return [
      { code: 'CA', name: 'Canada', region: 'North America', currency: 'CAD' },
      { code: 'NG', name: 'Nigeria', region: 'Africa', currency: 'NGN' },
      { code: 'GB', name: 'United Kingdom', region: 'Europe', currency: 'GBP' },
      { code: 'US', name: 'United States', region: 'North America', currency: 'USD' },
      { code: 'GH', name: 'Ghana', region: 'Africa', currency: 'GHS' },
      { code: 'KE', name: 'Kenya', region: 'Africa', currency: 'KES' },
      { code: 'ZA', name: 'South Africa', region: 'Africa', currency: 'ZAR' },
      { code: 'AU', name: 'Australia', region: 'Oceania', currency: 'AUD' },
      { code: 'IE', name: 'Ireland', region: 'Europe', currency: 'EUR' },
      { code: 'NZ', name: 'New Zealand', region: 'Oceania', currency: 'NZD' },
      { code: 'SG', name: 'Singapore', region: 'Asia', currency: 'SGD' },
      { code: 'IN', name: 'India', region: 'Asia', currency: 'INR' },
    ];
  }

  async requestShowcaseImageUploadUrl(
    organizationId: string,
    userId: string,
    dto: RequestShowcaseUploadUrlDTO,
  ): Promise<ShowcaseUploadUrlResponseDTO> {
    if (!this.firebaseStorage) {
      throw new NotFoundException('Storage service is not available');
    }
    return this.firebaseStorage.generateUploadUrl({
      folder: 'org-logos',
      orgId: organizationId,
      userId,
      fileExtension: dto.fileExtension,
      contentType: dto.contentType,
      maxSizeBytes: 10 * 1024 * 1024,
    });
  }
}
