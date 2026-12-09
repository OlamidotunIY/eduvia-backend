import { ForbiddenException } from '@nestjs/common';
import { OrganizationPermission } from '../../org/domain';
import { GetOrgAnalyticsQuery } from '../../progress/application/queries/get-org-analytics/get-org-analytics.query';
import { GetOrgAnalyticsHandler } from '../../progress/application/queries/get-org-analytics/get-org-analytics.handler';
import { GetClassroomPerformanceSummaryQuery } from '../../progress/application/queries/get-classroom-performance-summary/get-classroom-performance-summary.query';
import { GetClassroomPerformanceSummaryHandler } from '../../progress/application/queries/get-classroom-performance-summary/get-classroom-performance-summary.handler';
import { GetLearningTrendsQuery } from '../../progress/application/queries/get-learning-trends/get-learning-trends.query';
import { GetLearningTrendsHandler } from '../../progress/application/queries/get-learning-trends/get-learning-trends.handler';
import {
  AiActionProposalStatus,
  AiDelegationCategory,
  AiDelegationMode,
  AiTeacherDelegationPolicy,
  findAiWriteToolDescriptor,
} from '../domain';
import { AiToolGatewayService } from '../application/services/ai-tool-gateway.service';
import { AiActionExecutorService } from '../application/services/ai-action-executor.service';
import { ProposeAiActionCommand } from '../application/commands/propose-ai-action/propose-ai-action.command';
import { ProposeAiActionHandler } from '../application/commands/propose-ai-action/propose-ai-action.handler';

describe('Phase 8 Reporting & Analytical Intelligence', () => {
  it('computes real avgStudentScorePercent and studentRetentionRate in GetOrgAnalyticsHandler', async () => {
    const now = new Date();
    const snapshotRepo = {
      findByOrgAndDate: jest.fn(),
      findLatestByOrg: jest.fn().mockResolvedValue(null),
      save: jest.fn(),
      findHistoryByOrg: jest.fn().mockResolvedValue([]),
    };
    const readRepo = {
      getOrgAnalyticsSourceData: jest.fn().mockResolvedValue({
        memberships: [{ userId: 'teacher-1', role: 'Teacher' }],
        studentEnrollments: [{ studentId: 's-1' }, { studentId: 's-2' }],
        lessonsThisMonth: [
          { status: 'COMPLETED', teacherId: 'teacher-1', scheduledAt: now },
          { status: 'SCHEDULED', teacherId: 'teacher-1', scheduledAt: now },
        ],
        lessonsLastMonth: [],
        reportsThisMonth: [
          {
            teacherId: 'teacher-1',
            submittedAt: new Date(now.getTime() + 3600000),
            createdAt: now,
            scorePercent: 80,
            classroomId: 'cls-1',
          },
          {
            teacherId: 'teacher-1',
            submittedAt: new Date(now.getTime() + 3600000),
            createdAt: now,
            scorePercent: 90,
            classroomId: 'cls-1',
          },
        ],
        teacherClassrooms: [
          {
            classroomId: 'cls-1',
            primaryTeacherId: 'teacher-1',
            activeEnrollmentsCount: 3,
            totalEnrollmentsCount: 4,
          },
        ],
        users: [
          {
            id: 'teacher-1',
            firstName: 'Ada',
            lastName: 'Lovelace',
            image: null,
          },
        ],
        atRiskSummaries: [],
        studentUsers: [],
        totalInvitations: 5,
        registeredInvitations: 4,
        engagedStudents: 3,
      }),
    };

    const handler = new GetOrgAnalyticsHandler(
      snapshotRepo as any,
      readRepo as any,
    );
    const analytics = await handler.execute(new GetOrgAnalyticsQuery('org-1'));

    expect(analytics.teacherPerformance).toHaveLength(1);
    expect(analytics.teacherPerformance[0].avgStudentScorePercent).toBe(85);
    expect(analytics.teacherPerformance[0].studentRetentionRate).toBe(75);
  });

  it('computes deterministic classroom performance summary with missing-data disclosure and ownership enforcement', async () => {
    const progressReadRepo = {
      getClassroomPerformanceData: jest.fn(),
    };
    const handler = new GetClassroomPerformanceSummaryHandler(
      progressReadRepo as any,
    );

    progressReadRepo.getClassroomPerformanceData.mockResolvedValueOnce({
      classroom: {
        id: 'cls-1',
        orgId: 'org-1',
        name: 'Algebra I',
        subjectId: 'subj-math',
        primaryTeacherId: 'teacher-real',
        status: 'active',
      },
      subjectName: 'Mathematics',
      enrollments: [
        { studentId: 's-1', status: 'active' },
        { studentId: 's-2', status: 'paused' },
      ],
      lessons: [
        { id: 'les-1', status: 'COMPLETED', scheduledAt: new Date() },
        { id: 'les-2', status: 'COMPLETED', scheduledAt: new Date() },
      ],
      reports: [
        {
          id: 'rep-1',
          lessonId: 'les-1',
          studentId: 's-1',
          status: 'submitted',
          attendanceStatus: 'attended',
          scorePercent: 84,
          overallRating: 4,
          parentCanView: true,
          submittedAt: new Date(),
        },
      ],
      progressSummaries: [
        {
          studentId: 's-1',
          averageScorePercent: 84,
          overallMasteryLevel: 0.82,
          totalLessonsAttended: 4,
          totalLessonsMissed: 0,
        },
      ],
      users: [
        { id: 's-1', firstName: 'Maya', lastName: 'Lin' },
        { id: 's-2', firstName: 'Sam', lastName: 'Cole' },
      ],
    });

    await expect(
      handler.execute(
        new GetClassroomPerformanceSummaryQuery('org-1', 'cls-1', {
          teacherId: 'other-teacher',
          enforceTeacherOwnership: true,
        }),
      ),
    ).rejects.toThrow(ForbiddenException);

    // Repeat with owner teacher
    progressReadRepo.getClassroomPerformanceData.mockResolvedValueOnce({
      classroom: {
        id: 'cls-1',
        orgId: 'org-1',
        name: 'Algebra I',
        subjectId: 'subj-math',
        primaryTeacherId: 'teacher-real',
        status: 'active',
      },
      subjectName: 'Mathematics',
      enrollments: [
        { studentId: 's-1', status: 'active' },
        { studentId: 's-2', status: 'paused' },
      ],
      lessons: [
        { id: 'les-1', status: 'COMPLETED', scheduledAt: new Date() },
        { id: 'les-2', status: 'COMPLETED', scheduledAt: new Date() },
      ],
      reports: [
        {
          id: 'rep-1',
          lessonId: 'les-1',
          studentId: 's-1',
          status: 'submitted',
          attendanceStatus: 'attended',
          scorePercent: 84,
          overallRating: 4,
          parentCanView: true,
          submittedAt: new Date(),
        },
      ],
      progressSummaries: [
        {
          studentId: 's-1',
          averageScorePercent: 84,
          overallMasteryLevel: 0.82,
          totalLessonsAttended: 4,
          totalLessonsMissed: 0,
        },
      ],
      users: [
        { id: 's-1', firstName: 'Maya', lastName: 'Lin' },
        { id: 's-2', firstName: 'Sam', lastName: 'Cole' },
      ],
    });

    const summary = await handler.execute(
      new GetClassroomPerformanceSummaryQuery('org-1', 'cls-1', {
        teacherId: 'teacher-real',
        enforceTeacherOwnership: true,
      }),
    );

    expect(summary.activeStudentCount).toBe(1);
    expect(summary.completedLessons).toBe(2);
    expect(summary.completionRatePercent).toBe(100);
    expect(summary.reportsSubmittedCount).toBe(1);
    expect(summary.reportsMissingCount).toBe(1);
    expect(summary.averageScorePercent).toBe(84);
    expect(summary.averageMasteryPercent).toBe(82);
    expect(summary.missingDataNotes).toContain(
      '1 completed lesson(s) are missing a lesson report.',
    );

    // Empty / unscored classroom explicitly returns null metrics (never invents 0% scores)
    progressReadRepo.getClassroomPerformanceData.mockResolvedValueOnce({
      classroom: {
        id: 'cls-empty',
        orgId: 'org-1',
        name: 'Physics',
        subjectId: 'subj-phy',
        primaryTeacherId: 'teacher-real',
        status: 'active',
      },
      subjectName: 'Physics',
      enrollments: [],
      lessons: [],
      reports: [],
      progressSummaries: [],
      users: [],
    });

    const emptySummary = await handler.execute(
      new GetClassroomPerformanceSummaryQuery('org-1', 'cls-empty', {
        teacherId: 'teacher-real',
        enforceTeacherOwnership: true,
      }),
    );
    expect(emptySummary.averageScorePercent).toBeNull();
    expect(emptySummary.attendanceRatePercent).toBeNull();
    expect(emptySummary.missingDataNotes.length).toBeGreaterThanOrEqual(2);
  });

  it('computes weekly learning trends and detects score improvement or insufficient data', async () => {
    const readRepo = {
      getLearningTrendsData: jest.fn().mockResolvedValueOnce({
        lessons: [
          {
            id: 'l-1',
            classroomId: 'cls-1',
            teacherId: 'teacher-1',
            status: 'COMPLETED',
            scheduledAt: new Date('2026-11-02T10:00:00Z'),
          },
          {
            id: 'l-2',
            classroomId: 'cls-1',
            teacherId: 'teacher-1',
            status: 'COMPLETED',
            scheduledAt: new Date('2026-11-16T10:00:00Z'),
          },
        ],
        reports: [
          {
            id: 'r-1',
            classroomId: 'cls-1',
            teacherId: 'teacher-1',
            studentId: 's-1',
            status: 'submitted',
            attendanceStatus: 'attended',
            scorePercent: 70,
            submittedAt: new Date('2026-11-02T12:00:00Z'),
            createdAt: new Date('2026-11-02T11:00:00Z'),
          },
          {
            id: 'r-2',
            classroomId: 'cls-1',
            teacherId: 'teacher-1',
            studentId: 's-1',
            status: 'submitted',
            attendanceStatus: 'attended',
            scorePercent: 85,
            submittedAt: new Date('2026-11-16T12:00:00Z'),
            createdAt: new Date('2026-11-16T11:00:00Z'),
          },
        ],
      }),
    };

    const handler = new GetLearningTrendsHandler(readRepo as any);
    const trends = await handler.execute(
      new GetLearningTrendsQuery('org-1', { classroomId: 'cls-1', weeks: 6 }),
    );

    expect(trends.buckets).toHaveLength(2);
    expect(trends.scoreDeltaPercent).toBe(15);
    expect(trends.trendDirection).toBe('improving');
    expect(trends.overallAverageScorePercent).toBe(77.5);
  });

  it('keeps draft_lesson_report private (parentCanView=false) and requires explicit approval for submit_lesson_report', async () => {
    const queryBus = {
      execute: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'les-1',
          classroomId: 'cls-1',
          teacherId: 'teacher-1',
          coverTeacherId: null,
        })
        .mockResolvedValueOnce({ id: 'rep-1' })
        .mockResolvedValueOnce({
          id: 'rep-1',
          teacherId: 'teacher-1',
          aiGeneratedSummary: 'Draft summary grounded in 84% score.',
          teacherApprovedAiSummary: null,
        }),
    };
    const commandBus = {
      execute: jest
        .fn()
        .mockResolvedValueOnce({ reportId: 'rep-1', status: 'ai_draft' })
        .mockResolvedValueOnce({ reportId: 'rep-1', status: 'teacher_reviewing' })
        .mockResolvedValueOnce({
          reportId: 'rep-1',
          status: 'submitted',
          parentCanView: true,
          submittedAt: new Date('2026-11-21T23:00:00Z'),
        }),
    };

    const gateway = new AiToolGatewayService(
      queryBus as any,
      { isMember: jest.fn().mockResolvedValue(true) } as any,
      { getUserById: jest.fn() } as any,
      { getStudentClassrooms: jest.fn().mockResolvedValue([]) } as any,
      commandBus as any,
    );

    const draftResult = await gateway.executeReadTool(
      {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [OrganizationPermission.REPORTS_CREATE],
      },
      'draft_lesson_report',
      {
        lessonId: 'les-1',
        aiGeneratedSummary: 'Student scored 84% and attended the session.',
      },
    );

    expect(draftResult.status).toBe('ai_draft');
    expect(draftResult.parentCanView).toBe(false);
    expect(draftResult.requiresTeacherApprovalToSubmit).toBe(true);

    // Dual-gate: even with pre_authorized policy, submit_lesson_report requires explicit confirmation
    const descriptor = findAiWriteToolDescriptor('submit_lesson_report');
    expect(descriptor?.alwaysRequireApproval).toBe(true);

    const executor = new AiActionExecutorService(
      commandBus as any,
      queryBus as any,
      { isMember: jest.fn().mockResolvedValue(true) } as any,
    );
    const propStore = new Map();
    const proposeHandler = new ProposeAiActionHandler(
      {
        findByOrgTeacherIdempotencyKey: jest.fn().mockResolvedValue(null),
        save: jest.fn(async (p) => propStore.set(p.id.unpack(), p)),
      } as any,
      { save: jest.fn(), countRecentAutoExecutions: jest.fn() } as any,
      {
        findByOrgTeacherCategory: jest.fn().mockResolvedValue(
          AiTeacherDelegationPolicy.create({
            orgId: 'org-1',
            teacherId: 'teacher-1',
            category: AiDelegationCategory.REPORTS_AND_ASSESSMENTS,
            mode: AiDelegationMode.PRE_AUTHORIZED,
          }),
        ),
      } as any,
      { save: jest.fn() } as any,
      executor,
    );

    const proposalRes = await proposeHandler.execute(
      new ProposeAiActionCommand(
        'org-1',
        'teacher-1',
        'conv-1',
        'corr-sub-1',
        [OrganizationPermission.REPORTS_SUBMIT],
        'submit_lesson_report',
        { reportId: 'rep-1' },
        'Submit reviewed lesson report rep-1 to parents',
        'idem-sub-rep-1',
      ),
    );
    expect(proposalRes.autoExecuted).toBe(false);
    expect(proposalRes.proposal.status).toBe(
      AiActionProposalStatus.PENDING_APPROVAL,
    );

    // Only once approved/executed via executor does parentCanView flip to true
    const submittedRes = await executor.executeApprovedAction({
      scope: {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [OrganizationPermission.REPORTS_SUBMIT],
      },
      toolName: 'submit_lesson_report',
      arguments: { reportId: 'rep-1' },
      correlationId: 'corr-exec-sub',
    });
    expect(submittedRes.status).toBe('submitted');
    expect(submittedRes.parentCanView).toBe(true);
  });
});
