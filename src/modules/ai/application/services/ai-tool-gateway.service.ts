import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  IClassroomQueryPort,
  IOrganizationQueryPort,
  IUserQueryPort,
  PrismaService,
} from '@modules/shared';
import {
  AI_ALL_TOOL_CATALOG,
  AI_READ_TOOL_CATALOG,
  AI_WRITE_TOOL_CATALOG,
  AiToolDescriptor,
  findAiToolDescriptor,
  stripToolIdentityOverrides,
} from '../../domain';
import { GetClassroomByIdQuery } from '../../../classroom/application/queries/get-classroom-by-id/get-classroom-by-id.query';
import { GetClassroomStudentsQuery } from '../../../classroom/application/queries/get-classroom-students/get-classroom-students.query';
import { GetLessonByIdQuery } from '../../../classroom/application/queries/get-lesson-by-id/get-lesson-by-id.query';
import { ListClassroomsQuery } from '../../../classroom/application/queries/list-classrooms/list-classrooms.query';
import { ListLessonsQuery } from '../../../classroom/application/queries/list-lessons/list-lessons.query';
import { GetBoardByLessonIdQuery } from '../../../board/application/queries/get-board-by-lesson-id/get-board-by-lesson-id.query';
import { ListBoardQuestionsQuery } from '../../../board/application/queries/list-board-questions/list-board-questions.query';
import { ListStudentResponsesQuery } from '../../../board/application/queries/list-student-responses/list-student-responses.query';
import { GetStudentMasteryQuery } from '../../../assessment/application/queries/get-student-mastery/get-student-mastery.query';
import { AttachAiSummaryCommand } from '../../../progress/application/commands/attach-ai-summary/attach-ai-summary.command';
import { CreateLessonReportCommand } from '../../../progress/application/commands/create-lesson-report/create-lesson-report.command';
import { GetClassroomPerformanceSummaryQuery } from '../../../progress/application/queries/get-classroom-performance-summary/get-classroom-performance-summary.query';
import { GetLearningTrendsQuery } from '../../../progress/application/queries/get-learning-trends/get-learning-trends.query';
import { GetLessonReportByLessonQuery } from '../../../progress/application/queries/get-lesson-report-by-lesson/get-lesson-report-by-lesson.query';
import { GetMissingReportLessonsQuery } from '../../../progress/application/queries/get-missing-report-lessons/get-missing-report-lessons.query';
import { GetOrgAnalyticsQuery } from '../../../progress/application/queries/get-org-analytics/get-org-analytics.query';
import { GetStudentLessonHistoryQuery } from '../../../progress/application/queries/get-student-lesson-history/get-student-lesson-history.query';
import { GetStudentProgressQuery } from '../../../progress/application/queries/get-student-progress/get-student-progress.query';
import { GetOrganizationMembersQuery } from '../../../org/application/queries/get-org-members/get-org-members.query';
import { GetConversationDetailQuery } from '../../../messaging/application/queries/get-conversation-detail/get-conversation-detail.query';
import { GetUserConversationsQuery } from '../../../messaging/application/queries/get-user-conversations/get-user-conversations.query';
import { OrganizationPermission } from '../../../org/domain';
import {
  compactObject,
  projectBoardQuestion,
  projectBoardSummary,
  projectClassroomDetails,
  projectClassroomListItem,
  projectClassroomStudent,
  projectConversationDetail,
  projectConversationListItem,
  projectLearningTrends,
  projectLessonDetails,
  projectLessonListItem,
  projectLessonReport,
  projectMasteryRecord,
  projectPerformanceSummary,
  projectStudentProgressItem,
  projectStudentResponse,
  toIsoOrUndefined,
} from './ai-tool-projector';

export interface AiToolExecutionScope {
  orgId: string;
  teacherId: string;
  livePermissions: string[];
}

@Injectable()
export class AiToolGatewayService {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly orgQueryPort: IOrganizationQueryPort,
    private readonly userQueryPort: IUserQueryPort,
    private readonly classroomQueryPort: IClassroomQueryPort,
    @Optional()
    private readonly commandBus?: CommandBus,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  public listPermittedReadTools(livePermissions: string[]): AiToolDescriptor[] {
    const allowedSet = new Set(livePermissions);
    return AI_READ_TOOL_CATALOG.filter(
      (tool) =>
        tool.mode === 'read' && allowedSet.has(tool.requiredPermission),
    );
  }

  public listPermittedWriteTools(
    livePermissions: string[],
  ): AiToolDescriptor[] {
    const allowedSet = new Set(livePermissions);
    return AI_WRITE_TOOL_CATALOG.filter(
      (tool) =>
        tool.mode === 'write' && allowedSet.has(tool.requiredPermission),
    );
  }

  public listPermittedTools(
    livePermissions: string[],
    includeWriteTools = true,
  ): AiToolDescriptor[] {
    const allowedSet = new Set(livePermissions);
    const source = includeWriteTools
      ? AI_ALL_TOOL_CATALOG
      : AI_READ_TOOL_CATALOG;
    return source.filter((tool) => allowedSet.has(tool.requiredPermission));
  }

  public async executeReadTool(
    scope: AiToolExecutionScope,
    toolName: string,
    rawArguments: Record<string, any>,
  ): Promise<Record<string, any>> {
    const descriptor = findAiToolDescriptor(toolName);
    if (!descriptor) {
      throw new ForbiddenException(`Unknown or unauthorized tool '${toolName}'.`);
    }
    if (descriptor.mode !== 'read') {
      throw new ForbiddenException(
        `Tool '${toolName}' requires approval workflow and is disabled in Read-Only mode.`,
      );
    }
    if (!scope.livePermissions.includes(descriptor.requiredPermission)) {
      throw new ForbiddenException(
        `Teacher lacks permission '${descriptor.requiredPermission}' required by '${toolName}'.`,
      );
    }

    const args = stripToolIdentityOverrides(rawArguments);

    switch (descriptor.name) {
      case 'get_my_classrooms':
        return this.getMyClassrooms(scope, args);
      case 'get_classroom_details':
        return this.getClassroomDetails(scope, args);
      case 'get_classroom_students':
        return this.getClassroomStudents(scope, args);
      case 'search_organization_students':
        return this.searchOrganizationStudents(scope, args);
      case 'get_student_academic_profile':
        return this.getStudentAcademicProfile(scope, args);
      case 'get_my_lessons':
        return this.getMyLessons(scope, args);
      case 'get_lesson_details':
        return this.getLessonDetails(scope, args);
      case 'get_assignment_details':
        return this.getAssignmentDetails(scope, args);
      case 'get_assignment_submissions':
        return this.getAssignmentSubmissions(scope, args);
      case 'get_student_progress':
        return this.getStudentProgress(scope, args);
      case 'get_lesson_report':
        return this.getLessonReport(scope, args);
      case 'get_organization_analytics':
        return this.getOrganizationAnalytics(scope, args);
      case 'get_classroom_messages':
        return this.getClassroomMessages(scope, args);
      case 'get_classroom_performance_summary':
        return this.getClassroomPerformanceSummary(scope, args);
      case 'get_learning_trends':
        return this.getLearningTrends(scope, args);
      case 'draft_lesson_report':
        return this.draftLessonReport(scope, args);
      case 'list_subjects':
        return this.listSubjects(scope, args);
      default:
        throw new ForbiddenException(`Tool '${toolName}' is not registered.`);
    }
  }

  private async listSubjects(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ): Promise<Record<string, any>> {
    if (!this.prisma) {
      return { subjects: [] };
    }
    const subjects = await this.prisma.organizationSubject.findMany({
      where: { orgId: scope.orgId, isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
    const search =
      typeof args.search === 'string'
        ? args.search.trim().toLowerCase()
        : typeof args.code === 'string'
          ? args.code.trim().toLowerCase()
          : '';
    const filtered = search
      ? subjects.filter((s) => s.name.toLowerCase().includes(search))
      : subjects;
    return {
      total: filtered.length,
      subjects: filtered.slice(0, 30),
    };
  }

  private hasOrgWideView(permissions: string[]): boolean {
    return (
      permissions.includes(OrganizationPermission.ANALYTICS_READ) &&
      permissions.includes(OrganizationPermission.MEMBERS_MANAGE)
    );
  }

  private requireStringArg(args: Record<string, any>, key: string): string {
    const val = args[key];
    if (typeof val !== 'string' || !val.trim()) {
      throw new BadRequestException(`Tool argument '${key}' is required.`);
    }
    return val.trim();
  }

  private boundedLimit(raw: unknown, fallback = 20, max = 50): number {
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) {
      return fallback;
    }
    return Math.min(Math.floor(num), max);
  }

  private async assertClassroomReadable(
    scope: AiToolExecutionScope,
    classroomId: string,
  ): Promise<any> {
    const classroom = await this.queryBus.execute(
      new GetClassroomByIdQuery(classroomId, scope.orgId),
    );
    if (
      !this.hasOrgWideView(scope.livePermissions) &&
      classroom.primaryTeacherId !== scope.teacherId
    ) {
      throw new ForbiddenException(
        'Teachers may only inspect classrooms they teach.',
      );
    }
    return classroom;
  }

  private async assertLessonReadable(
    scope: AiToolExecutionScope,
    lessonId: string,
  ): Promise<any> {
    const lesson = await this.queryBus.execute(
      new GetLessonByIdQuery(lessonId, scope.orgId),
    );
    if (
      !this.hasOrgWideView(scope.livePermissions) &&
      lesson.teacherId !== scope.teacherId &&
      lesson.coverTeacherId !== scope.teacherId
    ) {
      throw new ForbiddenException(
        'Teachers may only inspect lessons they teach or cover.',
      );
    }
    return lesson;
  }

  private async assertStudentInOrg(
    orgId: string,
    studentId: string,
  ): Promise<void> {
    const isMember = await this.orgQueryPort.isMember(orgId, studentId);
    if (isMember) {
      return;
    }
    const classrooms =
      await this.classroomQueryPort.getStudentClassrooms(studentId);
    const inOrg = classrooms.some((cls) => cls.orgId === orgId);
    if (!inOrg) {
      throw new ForbiddenException(
        `Student '${studentId}' is not enrolled or a member in this organization.`,
      );
    }
  }

  private async getMyClassrooms(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const items: any[] = await this.queryBus.execute(
      new ListClassroomsQuery(scope.orgId, scope.teacherId),
    );
    const statusFilter =
      typeof args.status === 'string' ? args.status.trim() : null;
    const filtered = statusFilter
      ? items.filter((c) => c.status === statusFilter)
      : items;
    const limit = this.boundedLimit(args.limit, 25, 50);
    return {
      total: filtered.length,
      classrooms: filtered.slice(0, limit).map(projectClassroomListItem),
    };
  }

  private async getClassroomDetails(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const classroomId = this.requireStringArg(args, 'classroomId');
    const classroom = await this.assertClassroomReadable(scope, classroomId);
    return { classroom: projectClassroomDetails(classroom) };
  }

  private async getClassroomStudents(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const classroomId = this.requireStringArg(args, 'classroomId');
    await this.assertClassroomReadable(scope, classroomId);
    const students: any[] = await this.queryBus.execute(
      new GetClassroomStudentsQuery(classroomId, scope.orgId),
    );
    return {
      classroomId,
      total: students.length,
      students: students.map(projectClassroomStudent),
    };
  }

  private async searchOrganizationStudents(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const members: any[] = await this.queryBus.execute(
      new GetOrganizationMembersQuery(scope.orgId, scope.teacherId),
    );
    const queryStr =
      typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
    const limit = this.boundedLimit(args.limit, 20, 50);

    const students = members
      .filter((m) => String(m.role ?? '').toLowerCase() === 'student')
      .filter((m) => {
        if (!queryStr) {
          return true;
        }
        const name = String(
          m.fullName ||
            `${m.firstName ?? ''} ${m.lastName ?? ''}` ||
            m.user?.fullName ||
            '',
        ).toLowerCase();
        const email = String(m.email || m.user?.email || '').toLowerCase();
        return name.includes(queryStr) || email.includes(queryStr);
      })
      .slice(0, limit)
      .map((m) => ({
        userId: m.userId,
        status: m.status,
        fullName:
          m.fullName ||
          m.user?.fullName ||
          `${m.firstName ?? ''} ${m.lastName ?? ''}`.trim(),
        email: m.email || m.user?.email || null,
      }));

    return {
      total: students.length,
      students,
    };
  }

  private async getStudentAcademicProfile(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const studentId = this.requireStringArg(args, 'studentId');
    await this.assertStudentInOrg(scope.orgId, studentId);

    const [user, allClassrooms, progress, mastery, recentLessons] =
      await Promise.all([
        this.userQueryPort.getUserById(studentId),
        this.classroomQueryPort.getStudentClassrooms(studentId),
        this.queryBus.execute(
          new GetStudentProgressQuery(studentId, scope.orgId),
        ),
        this.queryBus.execute(
          new GetStudentMasteryQuery(studentId, scope.orgId),
        ),
        this.queryBus.execute(
          new GetStudentLessonHistoryQuery(studentId, scope.orgId, {
            skip: 0,
            take: 10,
          }),
        ),
      ]);

    return {
      student: user
        ? compactObject({
            id: user.id,
            name: `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(),
            timezone: user.timezone,
          })
        : { id: studentId },
      classrooms: allClassrooms
        .filter((c) => c.orgId === scope.orgId)
        .map((c: any) =>
          compactObject({
            id: c.id ?? c.classroomId,
            name: c.name ?? c.classroomName,
            subjectName: c.subjectName,
          }),
        ),
      progress: Array.isArray(progress)
        ? progress.map(projectStudentProgressItem)
        : progress,
      masteryRecords: Array.isArray(mastery)
        ? mastery.slice(0, 10).map(projectMasteryRecord)
        : mastery,
      recentLessons: Array.isArray(recentLessons)
        ? recentLessons
            .slice(0, 5)
            .map((l: any) => projectLessonListItem(l))
        : recentLessons,
    };
  }

  private async getMyLessons(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const fromDate =
      typeof args.fromDate === 'string' && args.fromDate
        ? new Date(args.fromDate)
        : undefined;
    const toDate =
      typeof args.toDate === 'string' && args.toDate
        ? new Date(args.toDate)
        : undefined;

    if (fromDate && Number.isNaN(fromDate.getTime())) {
      throw new BadRequestException('Invalid fromDate timestamp.');
    }
    if (toDate && Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Invalid toDate timestamp.');
    }

    const classroomFilter =
      typeof args.classroomId === 'string' && args.classroomId.trim()
        ? args.classroomId.trim()
        : null;
    const statusFilter =
      typeof args.status === 'string' && args.status.trim()
        ? args.status.trim()
        : undefined;
    const limit = this.boundedLimit(args.limit, 50, 100);

    // Direct lean Prisma select avoids fetching unused lesson columns and scales cleanly for bulk reads.
    if (this.prisma) {
      const where: Record<string, any> = {
        orgId: scope.orgId,
        ...(this.hasOrgWideView(scope.livePermissions)
          ? {}
          : {
              OR: [
                { teacherId: scope.teacherId },
                { coverTeacherId: scope.teacherId },
              ],
            }),
        ...(classroomFilter ? { classroomId: classroomFilter } : {}),
        ...(statusFilter ? { status: statusFilter.toUpperCase() as any } : {}),
        ...(fromDate || toDate
          ? {
              scheduledAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
      };

      const [total, rows] = await Promise.all([
        this.prisma.lesson.count({ where }),
        this.prisma.lesson.findMany({
          where,
          orderBy: { scheduledAt: 'asc' },
          take: limit,
          select: {
            id: true,
            classroomId: true,
            scheduledAt: true,
            durationMins: true,
            status: true,
          },
        }),
      ]);

      return compactObject({
        classroomId: classroomFilter ?? undefined,
        total,
        returned: rows.length,
        hasMore: total > rows.length,
        lessons: rows.map((row) =>
          projectLessonListItem(row, {
            omitClassroomId: Boolean(classroomFilter),
          }),
        ),
      });
    }

    const lessons: any[] = await this.queryBus.execute(
      new ListLessonsQuery(scope.orgId, {
        teacherId: scope.teacherId,
        status: statusFilter as any,
        fromDate,
        toDate,
      }),
    );

    const filtered = classroomFilter
      ? lessons.filter((l) => l.classroomId === classroomFilter)
      : lessons;

    const sliced = filtered.slice(0, limit);
    return compactObject({
      classroomId: classroomFilter ?? undefined,
      total: filtered.length,
      returned: sliced.length,
      hasMore: filtered.length > sliced.length,
      lessons: sliced.map((l) =>
        projectLessonListItem(l, {
          omitClassroomId: Boolean(classroomFilter),
        }),
      ),
    });
  }

  private async getLessonDetails(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const lessonId = this.requireStringArg(args, 'lessonId');
    const lesson = await this.assertLessonReadable(scope, lessonId);
    return { lesson: projectLessonDetails(lesson) };
  }

  private async getAssignmentDetails(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const lessonId = this.requireStringArg(args, 'lessonId');
    await this.assertLessonReadable(scope, lessonId);

    // Direct lean Prisma select guarantees canvasState (often 50KB-200KB+) is NEVER fetched from MySQL.
    const board = this.prisma
      ? await this.prisma.learningBoard.findFirst({
          where: { lessonId, orgId: scope.orgId },
          select: {
            id: true,
            mode: true,
            planObjectives: true,
            planTopicNodeIds: true,
            planNotes: true,
            planHomework: true,
          },
        })
      : await this.queryBus.execute(
          new GetBoardByLessonIdQuery(lessonId, scope.orgId),
        );

    if (!board) {
      return { board: null, questions: [] };
    }

    const questions: any[] = await this.queryBus.execute(
      new ListBoardQuestionsQuery(board.id),
    );
    return {
      board: projectBoardSummary(board),
      questions: questions.map(projectBoardQuestion),
    };
  }

  private async getAssignmentSubmissions(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const lessonId = this.requireStringArg(args, 'lessonId');
    await this.assertLessonReadable(scope, lessonId);

    // Select only board.id so canvasState is never loaded from MySQL.
    const board = this.prisma
      ? await this.prisma.learningBoard.findFirst({
          where: { lessonId, orgId: scope.orgId },
          select: { id: true },
        })
      : await this.queryBus.execute(
          new GetBoardByLessonIdQuery(lessonId, scope.orgId),
        );

    if (!board) {
      return { lessonId, boardId: null, submissions: [] };
    }

    const questions: any[] = await this.queryBus.execute(
      new ListBoardQuestionsQuery(board.id),
    );

    const targetQuestionId =
      typeof args.boardQuestionId === 'string' && args.boardQuestionId.trim()
        ? args.boardQuestionId.trim()
        : null;

    if (targetQuestionId) {
      const ownsQuestion = questions.some((q) => q.id === targetQuestionId);
      if (!ownsQuestion) {
        throw new ForbiddenException(
          `Board question '${targetQuestionId}' does not belong to lesson '${lessonId}'.`,
        );
      }
      const responses: any[] = await this.queryBus.execute(
        new ListStudentResponsesQuery(targetQuestionId),
      );
      return {
        lessonId,
        boardId: board.id,
        submissions: [
          {
            boardQuestionId: targetQuestionId,
            totalResponses: responses.length,
            responses: responses.slice(0, 25).map(projectStudentResponse),
          },
        ],
      };
    }

    const submissions = await Promise.all(
      questions.slice(0, 15).map(async (q) => {
        const responses: any[] = await this.queryBus.execute(
          new ListStudentResponsesQuery(q.id),
        );
        return {
          boardQuestionId: q.id,
          totalResponses: responses.length,
          responses: responses.slice(0, 15).map(projectStudentResponse),
        };
      }),
    );

    return {
      lessonId,
      boardId: board.id,
      submissions,
    };
  }

  private async getStudentProgress(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const studentId = this.requireStringArg(args, 'studentId');
    await this.assertStudentInOrg(scope.orgId, studentId);
    const subjectId =
      typeof args.subjectId === 'string' && args.subjectId.trim()
        ? args.subjectId.trim()
        : undefined;

    const [progress, mastery] = await Promise.all([
      this.queryBus.execute(
        new GetStudentProgressQuery(studentId, scope.orgId, subjectId),
      ),
      this.queryBus.execute(new GetStudentMasteryQuery(studentId, scope.orgId)),
    ]);

    return {
      studentId,
      progress: Array.isArray(progress)
        ? progress.map(projectStudentProgressItem)
        : progress,
      masteryRecords: Array.isArray(mastery)
        ? mastery.slice(0, 15).map(projectMasteryRecord)
        : mastery,
    };
  }

  private async getLessonReport(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const lessonId = this.requireStringArg(args, 'lessonId');
    await this.assertLessonReadable(scope, lessonId);
    const report = await this.queryBus.execute(
      new GetLessonReportByLessonQuery(lessonId, 'teacher', scope.orgId),
    );
    return { report: projectLessonReport(report) };
  }

  private async getOrganizationAnalytics(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const analytics: any = await this.queryBus.execute(
      new GetOrgAnalyticsQuery(scope.orgId),
    );
    const includeMissing = args.includeMissingReports !== false;
    const missingReports: any[] = includeMissing
      ? await this.queryBus.execute(
          new GetMissingReportLessonsQuery(scope.orgId, {
            teacherId: scope.teacherId,
          }),
        )
      : [];

    const leanMissing = Array.isArray(missingReports)
      ? missingReports.slice(0, 10).map((m: any) =>
          compactObject({
            lessonId: m?.lessonId ?? m?.id,
            classroomName: m?.classroomName ?? m?.classroom?.name,
            scheduledAt: toIsoOrUndefined(m?.scheduledAt),
          }),
        )
      : [];

    return {
      analytics: analytics && typeof analytics === 'object'
        ? compactObject({
            activeClassrooms: analytics.activeClassrooms ?? analytics.totalClassrooms,
            activeStudents: analytics.activeStudents ?? analytics.totalStudents,
            scheduledLessons: analytics.scheduledLessons,
            completedLessons: analytics.completedLessons,
            avgScore: analytics.averageScore ?? analytics.avgScore,
            attendanceRate: analytics.attendanceRate,
          })
        : analytics,
      missingReportsCount: Array.isArray(missingReports)
        ? missingReports.length
        : 0,
      missingReports: leanMissing,
    };
  }

  private async getClassroomMessages(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const limit = this.boundedLimit(args.limit, 10, 20);
    const targetConversationId =
      typeof args.conversationId === 'string' && args.conversationId.trim()
        ? args.conversationId.trim()
        : null;

    if (targetConversationId) {
      const detail = await this.queryBus.execute(
        new GetConversationDetailQuery(targetConversationId, scope.teacherId),
      );
      if (detail.orgId !== scope.orgId) {
        throw new ForbiddenException(
          'Conversation does not belong to active organization.',
        );
      }
      return {
        conversation: projectConversationDetail(detail, limit),
      };
    }

    const conversations: any[] = await this.queryBus.execute(
      new GetUserConversationsQuery(scope.teacherId, scope.orgId),
    );
    const classroomId =
      typeof args.classroomId === 'string' && args.classroomId.trim()
        ? args.classroomId.trim()
        : null;
    const filtered = classroomId
      ? conversations.filter((c) => c.classroomId === classroomId)
      : conversations;

    return {
      total: filtered.length,
      conversations: filtered.slice(0, limit).map(projectConversationListItem),
    };
  }

  private async getClassroomPerformanceSummary(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const classroomId = this.requireStringArg(args, 'classroomId');
    await this.assertClassroomReadable(scope, classroomId);
    const fromDate =
      typeof args.fromDate === 'string' && args.fromDate
        ? new Date(args.fromDate)
        : undefined;
    const toDate =
      typeof args.toDate === 'string' && args.toDate
        ? new Date(args.toDate)
        : undefined;
    const summary = await this.queryBus.execute(
      new GetClassroomPerformanceSummaryQuery(scope.orgId, classroomId, {
        teacherId: scope.teacherId,
        enforceTeacherOwnership: !this.hasOrgWideView(scope.livePermissions),
        fromDate,
        toDate,
      }),
    );
    return projectPerformanceSummary(summary);
  }

  private async getLearningTrends(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    const classroomId =
      typeof args.classroomId === 'string' && args.classroomId.trim()
        ? args.classroomId.trim()
        : undefined;
    if (classroomId) {
      await this.assertClassroomReadable(scope, classroomId);
    }
    const studentId =
      typeof args.studentId === 'string' && args.studentId.trim()
        ? args.studentId.trim()
        : undefined;
    if (studentId) {
      await this.assertStudentInOrg(scope.orgId, studentId);
    }
    const weeks =
      args.weeks !== undefined ? this.boundedLimit(args.weeks, 6, 12) : 6;

    const trends = await this.queryBus.execute(
      new GetLearningTrendsQuery(scope.orgId, {
        classroomId,
        studentId,
        teacherId: this.hasOrgWideView(scope.livePermissions)
          ? undefined
          : scope.teacherId,
        weeks,
      }),
    );
    return projectLearningTrends(trends);
  }

  private async draftLessonReport(
    scope: AiToolExecutionScope,
    args: Record<string, any>,
  ) {
    if (!this.commandBus) {
      throw new ForbiddenException(
        'CommandBus is required for report draft generation.',
      );
    }

    const lessonId = this.requireStringArg(args, 'lessonId');
    const summaryText = this.requireStringArg(args, 'aiGeneratedSummary');
    const lesson = await this.assertLessonReadable(scope, lessonId);

    let reportId =
      typeof args.reportId === 'string' && args.reportId.trim()
        ? args.reportId.trim()
        : null;

    if (!reportId) {
      const existing: any = await this.queryBus
        .execute(new GetLessonReportByLessonQuery(lessonId, 'teacher', scope.orgId))
        .catch(() => null);
      reportId = existing?.id ?? null;
    }

    if (!reportId) {
      let studentId =
        typeof args.studentId === 'string' && args.studentId.trim()
          ? args.studentId.trim()
          : null;
      if (!studentId) {
        const roster: any[] = await this.queryBus.execute(
          new GetClassroomStudentsQuery(lesson.classroomId, scope.orgId),
        );
        const firstActive = roster.find((s) => s.status === 'active') ?? roster[0];
        studentId = firstActive?.studentId ?? null;
      }
      if (!studentId) {
        throw new BadRequestException(
          'Cannot create a lesson report draft without an enrolled studentId.',
        );
      }
      await this.assertStudentInOrg(scope.orgId, studentId);

      const created: any = await this.commandBus.execute(
        new CreateLessonReportCommand({
          lessonId,
          orgId: scope.orgId,
          classroomId: lesson.classroomId,
          teacherId: scope.teacherId,
          studentId,
          actorUserId: scope.teacherId,
          enforceTeacherOwnership: !this.hasOrgWideView(scope.livePermissions),
        }),
      );
      reportId = typeof created === 'string' ? created : created?.reportId ?? created?.id;
    }

    if (!reportId) {
      throw new BadRequestException('Failed to resolve reportId for draft.');
    }

    const attached: any = await this.commandBus.execute(
      new AttachAiSummaryCommand({
        reportId,
        aiGeneratedSummary: summaryText,
      }),
    );

    return {
      reportId,
      lessonId,
      status: attached?.status ?? 'ai_draft',
      parentCanView: false,
      requiresTeacherApprovalToSubmit: true,
    };
  }
}
