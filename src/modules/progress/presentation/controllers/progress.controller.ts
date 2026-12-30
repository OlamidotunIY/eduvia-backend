import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Inject,
  Optional,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  CorrelationId,
  CurrentOrganizationAuthorization,
  CurrentUser,
  hasOrgWideAcademicManagement,
  IOrganizationAuthorizationQueryPort,
  OrganizationPermissionGuard,
  PrismaService,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import { ProgressService } from '../services/progress.service';
import {
  CreateLessonReportDto,
  UpdateLessonReportDto,
  ApproveAiSummaryDto,
  AddReportCommentDto,
  OrgAnalyticsResponseDTO,
  StudentChurnRiskDTO,
  TeacherPerformanceDTO,
} from '../dto';
import { CommentAuthorRole } from '../../domain';
import { OrganizationPermission } from '../../../org/domain';
import {
  OrgReportsResponseDto,
  MissingReportLessonItemDto,
} from '../../application/queries';

@ApiTags('Progress & Analytics')
@Controller()
@UseGuards(AuthGuard, OrganizationPermissionGuard)
export class ProgressController {
  constructor(
    private readonly progressService: ProgressService,
    @Optional()
    @Inject(IOrganizationAuthorizationQueryPort)
    private readonly orgAuthQueryPort?: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  private ownershipActor(
    user: CurrentUserPayload,
    auth?: OrganizationAuthorizationDTO,
  ) {
    return {
      actorUserId: user.userId,
      enforceTeacherOwnership: !hasOrgWideAcademicManagement(auth),
    };
  }

  private async isLinkedParentOfStudent(
    userId: string,
    studentId: string,
  ): Promise<boolean> {
    if (!this.prisma || !userId || !studentId) return false;
    const parent = await this.prisma.parentProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!parent) return false;
    const child = await this.prisma.studentProfile.findFirst({
      where: { id: studentId, parentId: parent.id },
      select: { id: true },
    });
    return Boolean(child);
  }

  private async assertStudentReadAccess(
    studentId: string,
    user: CurrentUserPayload,
    orgId?: string,
  ): Promise<string | undefined> {
    if (user?.userId === studentId) {
      return orgId;
    }
    if (
      user?.userId &&
      (await this.isLinkedParentOfStudent(user.userId, studentId))
    ) {
      return orgId;
    }
    if (!orgId) {
      throw new ForbiddenException(
        'Organization context is required to view student progress',
      );
    }
    const auth = await this.orgAuthQueryPort?.getEffectiveAuthorization(
      orgId,
      user.userId,
    );
    if (
      !auth?.isActive ||
      !auth.permissions.includes(OrganizationPermission.PROGRESS_READ)
    ) {
      throw new ForbiddenException(
        'You do not have permission to view this student progress',
      );
    }
    return orgId;
  }

  @Get('orgs/:orgId/lessons/:lessonId/report')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_READ)
  async getLessonReportByLesson(
    @Param('orgId') orgId: string,
    @Param('lessonId') lessonId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const requesterRole = user?.userType === 'parent' ? 'parent' : 'teacher';
    return this.progressService.getReportByLesson(lessonId, requesterRole, orgId);
  }

  @Get('orgs/:orgId/reports')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_READ)
  @ApiOkResponse({ type: OrgReportsResponseDto })
  async getOrgReports(
    @Param('orgId') orgId: string,
    @Query('status') status?: string,
    @Query('classroomId') classroomId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('teacherId') teacherId?: string,
    @Query('studentId') studentId?: string,
    @Query('attendanceStatus') attendanceStatus?: string,
    @Query('search') search?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.progressService.getOrgReports(orgId, {
      status,
      classroomId,
      subjectId,
      teacherId,
      studentId,
      attendanceStatus,
      search,
      from,
      to,
    });
  }

  @Get('orgs/:orgId/reports/missing-lessons')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_READ)
  @ApiOkResponse({ type: [MissingReportLessonItemDto] })
  async getMissingReportLessons(
    @Param('orgId') orgId: string,
    @Query('classroomId') classroomId?: string,
    @Query('teacherId') teacherId?: string,
    @Query('search') search?: string,
  ) {
    return this.progressService.getMissingReportLessons(orgId, {
      classroomId,
      teacherId,
      search,
    });
  }

  @Get('orgs/:orgId/reports/:reportId')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_READ)
  async getLessonReport(
    @Param('orgId') orgId: string,
    @Param('reportId') reportId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const requesterRole = user?.userType === 'parent' ? 'parent' : 'teacher';
    return this.progressService.getReport(reportId, requesterRole, orgId);
  }

  @Post('orgs/:orgId/reports')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_CREATE)
  async createReport(
    @Param('orgId') orgId: string,
    @Body() dto: CreateLessonReportDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.progressService.createReport(
      orgId,
      dto,
      correlationId,
      this.ownershipActor(user, auth),
    );
  }

  @Patch('orgs/:orgId/reports/:reportId')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_UPDATE)
  async updateReport(
    @Param('orgId') orgId: string,
    @Param('reportId') reportId: string,
    @Body() dto: UpdateLessonReportDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.progressService.updateReport(
      reportId,
      dto,
      orgId,
      this.ownershipActor(user, auth),
    );
  }

  @Post('orgs/:orgId/reports/:reportId/approve-ai')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_APPROVE_AI)
  async approveAiSummary(
    @Param('orgId') orgId: string,
    @Param('reportId') reportId: string,
    @Body() dto: ApproveAiSummaryDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.progressService.approveAiSummary(
      reportId,
      dto,
      orgId,
      this.ownershipActor(user, auth),
    );
  }

  @Post('orgs/:orgId/reports/:reportId/submit')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_SUBMIT)
  async submitReport(
    @Param('orgId') orgId: string,
    @Param('reportId') reportId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.progressService.submitReport(
      reportId,
      correlationId,
      orgId,
      this.ownershipActor(user, auth),
    );
  }

  @Post('orgs/:orgId/reports/:reportId/comments')
  @RequireOrganizationPermissions(OrganizationPermission.REPORTS_UPDATE)
  async addComment(
    @Param('orgId') orgId: string,
    @Param('reportId') reportId: string,
    @Body() dto: AddReportCommentDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
  ) {
    const authorRole =
      user?.userType === 'parent' ? CommentAuthorRole.parent : CommentAuthorRole.admin;
    const authorId = user?.userId ?? 'anonymous';
    return this.progressService.addComment(
      reportId,
      authorId,
      authorRole,
      dto,
      correlationId,
      orgId,
    );
  }

  @Get('students/:studentId/progress')
  async getStudentProgress(
    @Param('studentId') studentId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
    @Headers('x-organization-id') headerOrgId?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    const effectiveOrgId = await this.assertStudentReadAccess(
      studentId,
      user,
      orgId ?? headerOrgId,
    );
    return this.progressService.getStudentProgress(
      studentId,
      effectiveOrgId,
      subjectId,
    );
  }

  @Get('students/:studentId/mastery-graph')
  async getStudentMasteryGraph(
    @Param('studentId') studentId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
    @Headers('x-organization-id') headerOrgId?: string,
  ) {
    const effectiveOrgId = await this.assertStudentReadAccess(
      studentId,
      user,
      orgId ?? headerOrgId,
    );
    return this.progressService.getStudentMasteryGraph(
      studentId,
      effectiveOrgId,
    );
  }

  @Get('students/:studentId/lesson-history')
  async getStudentLessonHistory(
    @Param('studentId') studentId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
    @Headers('x-organization-id') headerOrgId?: string,
    @Query('skip') skip?: number,
    @Query('take') take?: number,
  ) {
    const effectiveOrgId = await this.assertStudentReadAccess(
      studentId,
      user,
      orgId ?? headerOrgId,
    );
    const pagination =
      skip !== undefined || take !== undefined
        ? {
            skip: skip ? Number(skip) : undefined,
            take: take ? Number(take) : undefined,
          }
        : undefined;
    return this.progressService.getStudentLessonHistory(
      studentId,
      effectiveOrgId,
      pagination,
    );
  }

  @Get('orgs/:orgId/analytics')
  @RequireOrganizationPermissions(OrganizationPermission.ANALYTICS_READ)
  @ApiOkResponse({ type: OrgAnalyticsResponseDTO })
  async getOrgAnalytics(
    @Param('orgId') orgId: string,
    @Query('date') dateStr?: string,
  ) {
    const date = dateStr ? new Date(dateStr) : undefined;
    return this.progressService.getOrgAnalytics(orgId, date);
  }

  @Get('orgs/:orgId/analytics/churn-risk')
  @RequireOrganizationPermissions(OrganizationPermission.ANALYTICS_READ)
  @ApiOkResponse({ type: [StudentChurnRiskDTO] })
  async getStudentChurnRisk(@Param('orgId') orgId: string) {
    return this.progressService.getStudentChurnRisk(orgId);
  }

  @Get('orgs/:orgId/analytics/teacher-performance')
  @RequireOrganizationPermissions(OrganizationPermission.ANALYTICS_READ)
  @ApiOkResponse({ type: [TeacherPerformanceDTO] })
  async getTeacherPerformance(@Param('orgId') orgId: string) {
    return this.progressService.getTeacherPerformance(orgId);
  }

  @Get('orgs/:orgId/analytics/classrooms/:classroomId/summary')
  @RequireOrganizationPermissions(OrganizationPermission.PROGRESS_READ)
  async getClassroomPerformanceSummary(
    @Param('orgId') orgId: string,
    @Param('classroomId') classroomId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() orgAuth: OrganizationAuthorizationDTO,
    @Query('fromDate') fromDateStr?: string,
    @Query('toDate') toDateStr?: string,
  ) {
    const actor = this.ownershipActor(user, orgAuth);
    return this.progressService.getClassroomPerformanceSummary(
      orgId,
      classroomId,
      {
        teacherId: actor.actorUserId,
        enforceTeacherOwnership: actor.enforceTeacherOwnership,
        fromDate: fromDateStr ? new Date(fromDateStr) : undefined,
        toDate: toDateStr ? new Date(toDateStr) : undefined,
      },
    );
  }

  @Get('orgs/:orgId/analytics/trends')
  @RequireOrganizationPermissions(OrganizationPermission.PROGRESS_READ)
  async getLearningTrends(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() orgAuth: OrganizationAuthorizationDTO,
    @Query('classroomId') classroomId?: string,
    @Query('studentId') studentId?: string,
    @Query('weeks') weeks?: string,
  ) {
    const actor = this.ownershipActor(user, orgAuth);
    return this.progressService.getLearningTrends(orgId, {
      classroomId,
      studentId,
      teacherId: actor.enforceTeacherOwnership ? actor.actorUserId : undefined,
      weeks: weeks ? Number(weeks) : undefined,
    });
  }

  @Get('orgs/:orgId/progress/students')
  @RequireOrganizationPermissions(OrganizationPermission.PROGRESS_READ)
  async getOrgStudentsProgress(
    @Param('orgId') orgId: string,
    @Query('classroomId') classroomId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('search') search?: string,
    @Query('masteryTier') masteryTier?: string,
  ) {
    return this.progressService.getOrgStudentsProgress(orgId, {
      classroomId,
      subjectId,
      search,
      masteryTier,
    });
  }

  @Get('orgs/:orgId/students/progress')
  @RequireOrganizationPermissions(OrganizationPermission.PROGRESS_READ)
  async getOrgStudentsProgressAlias(
    @Param('orgId') orgId: string,
    @Query('classroomId') classroomId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('search') search?: string,
    @Query('masteryTier') masteryTier?: string,
  ) {
    return this.progressService.getOrgStudentsProgress(orgId, {
      classroomId,
      subjectId,
      search,
      masteryTier,
    });
  }
}
