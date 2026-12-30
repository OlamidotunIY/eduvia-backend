import { Injectable, Optional, Inject } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  CreateLessonReportCommand,
  ApproveAiSummaryCommand,
  UpdateLessonReportCommand,
  SubmitLessonReportCommand,
  ArchiveLessonReportCommand,
  AddReportCommentCommand,
} from '../../application/commands';
import {
  GetLessonReportQuery,
  GetLessonReportByLessonQuery,
  GetStudentProgressQuery,
  GetStudentLessonHistoryQuery,
  GetOrgAnalyticsQuery,
  GetStudentChurnRiskQuery,
  GetTeacherPerformanceQuery,
  GetOrgStudentsProgressQuery,
  type GetOrgStudentsProgressFilter,
  GetOrgReportsQuery,
  type GetOrgReportsFilter,
  GetMissingReportLessonsQuery,
  type GetMissingReportLessonsFilter,
  GetClassroomPerformanceSummaryQuery,
  GetLearningTrendsQuery,
} from '../../application/queries';
import {
  CreateLessonReportDto,
  UpdateLessonReportDto,
  ApproveAiSummaryDto,
  AddReportCommentDto,
} from '../dto';
import { CommentAuthorRole } from '../../domain';
import { IAssessmentQueryPort, ICurriculumQueryPort } from '@modules/shared';

@Injectable()
export class ProgressService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @Optional()
    @Inject(IAssessmentQueryPort)
    private readonly assessmentQueryPort?: IAssessmentQueryPort,
    @Optional()
    @Inject(ICurriculumQueryPort)
    private readonly curriculumQueryPort?: ICurriculumQueryPort,
  ) {}

  async createReport(
    orgId: string,
    dto: CreateLessonReportDto,
    correlationId?: string,
    actor?: { actorUserId?: string; enforceTeacherOwnership?: boolean },
  ) {
    return this.commandBus.execute(
      new CreateLessonReportCommand({
        lessonId: dto.lessonId,
        orgId,
        classroomId: dto.classroomId,
        teacherId: dto.teacherId,
        studentId: dto.studentId,
        topicNodeIds: dto.topicNodeIds,
        attendanceStatus: dto.attendanceStatus,
        teacherNarrative: dto.teacherNarrative,
        homeworkSet: dto.homeworkSet,
        nextSteps: dto.nextSteps,
        overallRating: dto.overallRating,
        correlationId,
        ...actor,
      }),
    );
  }

  async getReport(
    reportId: string,
    requesterRole?: 'teacher' | 'parent' | 'admin',
    orgId?: string,
  ) {
    return this.queryBus.execute(
      new GetLessonReportQuery(reportId, requesterRole, orgId),
    );
  }

  async getReportByLesson(
    lessonId: string,
    requesterRole?: 'teacher' | 'parent' | 'admin',
    orgId?: string,
  ) {
    return this.queryBus.execute(
      new GetLessonReportByLessonQuery(lessonId, requesterRole, orgId),
    );
  }

  async updateReport(
    reportId: string,
    dto: UpdateLessonReportDto,
    orgId?: string,
    actor?: { actorUserId?: string; enforceTeacherOwnership?: boolean },
  ) {
    return this.commandBus.execute(
      new UpdateLessonReportCommand({
        reportId,
        orgId,
        teacherNarrative: dto.teacherNarrative,
        topicNodeIds: dto.topicNodeIds,
        attendanceStatus: dto.attendanceStatus,
        homeworkSet: dto.homeworkSet,
        nextSteps: dto.nextSteps,
        overallRating: dto.overallRating,
        parentCanView: dto.parentCanView,
        ...actor,
      }),
    );
  }

  async approveAiSummary(
    reportId: string,
    dto: ApproveAiSummaryDto,
    orgId?: string,
    actor?: { actorUserId?: string; enforceTeacherOwnership?: boolean },
  ) {
    return this.commandBus.execute(
      new ApproveAiSummaryCommand({
        reportId,
        orgId,
        editedSummary: dto.editedSummary,
        ...actor,
      }),
    );
  }

  async submitReport(
    reportId: string,
    correlationId?: string,
    orgId?: string,
    actor?: { actorUserId?: string; enforceTeacherOwnership?: boolean },
  ) {
    return this.commandBus.execute(
      new SubmitLessonReportCommand({
        reportId,
        orgId,
        correlationId,
        ...actor,
      }),
    );
  }

  async archiveReport(reportId: string, correlationId?: string) {
    return this.commandBus.execute(
      new ArchiveLessonReportCommand({
        reportId,
        correlationId,
      }),
    );
  }

  async addComment(
    reportId: string,
    authorId: string,
    authorRole: CommentAuthorRole,
    dto: AddReportCommentDto,
    correlationId?: string,
    orgId?: string,
  ) {
    return this.commandBus.execute(
      new AddReportCommentCommand({
        reportId,
        orgId,
        authorId,
        authorRole,
        content: dto.content,
        parentCommentId: dto.parentCommentId,
        correlationId,
      }),
    );
  }

  async getStudentProgress(studentId: string, orgId?: string, subjectId?: string) {
    return this.queryBus.execute(
      new GetStudentProgressQuery(studentId, orgId, subjectId),
    );
  }

  async getStudentMasteryGraph(studentId: string, orgId?: string) {
    if (!this.assessmentQueryPort) {
      return [];
    }
    const records = await this.assessmentQueryPort.getStudentMasteryList(
      studentId,
      orgId,
    );
    if (records.length === 0) {
      return [];
    }

    const nodeCache = new Map<
      string,
      Awaited<ReturnType<ICurriculumQueryPort['getCurriculumNodeById']>>
    >();
    const loadNode = async (id: string) => {
      if (!this.curriculumQueryPort) return null;
      if (!nodeCache.has(id)) {
        nodeCache.set(
          id,
          await this.curriculumQueryPort.getCurriculumNodeById(id),
        );
      }
      return nodeCache.get(id) ?? null;
    };

    const enriched = await Promise.all(
      records.map(async (record) => {
        const node = await loadNode(record.curriculumNodeId);
        const parentNode = node?.parentNodeId
          ? await loadNode(node.parentNodeId)
          : null;
        const score = Math.round(
          Math.min(1, Math.max(0, record.masteryLevel)) * 100,
        );
        const status: 'mastered' | 'in_progress' | 'not_started' =
          score >= 80
            ? 'mastered'
            : score > 0 || record.assessmentCount > 0
              ? 'in_progress'
              : 'not_started';

        return {
          ...record,
          nodeId: record.curriculumNodeId,
          topicName: node?.name,
          subjectName: parentNode?.name,
          curriculumCode: node?.code ?? node?.courseCode ?? undefined,
          score,
          status,
          lastEvaluatedAt: record.lastUpdatedAt,
        };
      }),
    );

    return enriched;
  }

  async getStudentLessonHistory(
    studentId: string,
    orgId?: string,
    pagination?: { skip?: number; take?: number },
  ) {
    return this.queryBus.execute(
      new GetStudentLessonHistoryQuery(studentId, orgId, pagination),
    );
  }

  async getOrgAnalytics(orgId: string, date?: Date) {
    return this.queryBus.execute(new GetOrgAnalyticsQuery(orgId, date));
  }

  async getStudentChurnRisk(orgId: string) {
    return this.queryBus.execute(new GetStudentChurnRiskQuery(orgId));
  }

  async getTeacherPerformance(orgId: string) {
    return this.queryBus.execute(new GetTeacherPerformanceQuery(orgId));
  }

  async getOrgStudentsProgress(
    orgId: string,
    filters?: GetOrgStudentsProgressFilter,
  ) {
    return this.queryBus.execute(
      new GetOrgStudentsProgressQuery(orgId, filters),
    );
  }

  async getOrgReports(orgId: string, filters?: GetOrgReportsFilter) {
    return this.queryBus.execute(new GetOrgReportsQuery(orgId, filters));
  }

  async getMissingReportLessons(
    orgId: string,
    filters?: GetMissingReportLessonsFilter,
  ) {
    return this.queryBus.execute(
      new GetMissingReportLessonsQuery(orgId, filters),
    );
  }

  async getClassroomPerformanceSummary(
    orgId: string,
    classroomId: string,
    options?: {
      teacherId?: string;
      enforceTeacherOwnership?: boolean;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    return this.queryBus.execute(
      new GetClassroomPerformanceSummaryQuery(orgId, classroomId, options),
    );
  }

  async getLearningTrends(
    orgId: string,
    options?: {
      classroomId?: string;
      studentId?: string;
      teacherId?: string;
      weeks?: number;
    },
  ) {
    return this.queryBus.execute(new GetLearningTrendsQuery(orgId, options));
  }
}
