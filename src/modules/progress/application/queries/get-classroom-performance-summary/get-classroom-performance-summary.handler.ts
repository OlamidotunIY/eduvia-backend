import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IProgressReadRepository } from '../../../domain';
import { ClassroomPerformanceSummaryDto } from './classroom-performance-summary.dto';
import { GetClassroomPerformanceSummaryQuery } from './get-classroom-performance-summary.query';

@QueryHandler(GetClassroomPerformanceSummaryQuery)
export class GetClassroomPerformanceSummaryHandler
  implements
    IQueryHandler<
      GetClassroomPerformanceSummaryQuery,
      ClassroomPerformanceSummaryDto
    >
{
  constructor(private readonly progressReadRepo: IProgressReadRepository) {}

  public async execute(
    query: GetClassroomPerformanceSummaryQuery,
  ): Promise<ClassroomPerformanceSummaryDto> {
    const data = await this.progressReadRepo.getClassroomPerformanceData(
      query.orgId,
      query.classroomId,
      query.options?.fromDate,
      query.options?.toDate,
    );

    if (!data.classroom) {
      throw new NotFoundException(
        `Classroom '${query.classroomId}' not found in organization.`,
      );
    }
    if (
      query.options?.enforceTeacherOwnership &&
      (!query.options.teacherId ||
        data.classroom.primaryTeacherId !== query.options.teacherId)
    ) {
      throw new ForbiddenException(
        'Teachers may only view performance summaries for classrooms they teach.',
      );
    }

    const activeEnrollments = data.enrollments.filter(
      (e) => e.status === 'active',
    );
    const totalLessons = data.lessons.length;
    const completedLessonsList = data.lessons.filter((l) =>
      ['COMPLETED', 'REPORTED', 'ARCHIVED'].includes(l.status),
    );
    const completedLessons = completedLessonsList.length;

    const reportedLessonIds = new Set(data.reports.map((r) => r.lessonId));
    const reportsSubmittedCount = data.reports.filter(
      (r) => r.status === 'submitted',
    ).length;
    const reportsDraftCount = data.reports.filter((r) =>
      ['draft', 'ai_draft', 'teacher_reviewing'].includes(r.status),
    ).length;
    const reportsMissingCount = completedLessonsList.filter(
      (l) => !reportedLessonIds.has(l.id),
    ).length;

    const scoredReports = data.reports.filter(
      (r) => typeof r.scorePercent === 'number',
    );
    const averageScorePercent =
      scoredReports.length > 0
        ? Number(
            (
              scoredReports.reduce(
                (sum, r) => sum + Number(r.scorePercent),
                0,
              ) / scoredReports.length
            ).toFixed(1),
          )
        : null;

    const attendedReports = data.reports.filter((r) =>
      ['attended', 'late'].includes(r.attendanceStatus),
    ).length;
    const attendanceRatePercent =
      data.reports.length > 0
        ? Number(((attendedReports / data.reports.length) * 100).toFixed(1))
        : null;

    const masteryValues = data.progressSummaries
      .map((s) => s.overallMasteryLevel)
      .filter((v): v is number => typeof v === 'number')
      .map((v) => (v <= 1 ? v * 100 : v));
    const averageMasteryPercent =
      masteryValues.length > 0
        ? Number(
            (
              masteryValues.reduce((sum, v) => sum + v, 0) /
              masteryValues.length
            ).toFixed(1),
          )
        : null;

    const userMap = new Map(data.users.map((u) => [u.id, u]));
    const summaryMap = new Map(
      data.progressSummaries.map((s) => [s.studentId, s]),
    );
    const studentIds = Array.from(
      new Set([
        ...data.enrollments.map((e) => e.studentId),
        ...data.reports.map((r) => r.studentId),
      ]),
    );
    const enrollmentStatusMap = new Map(
      data.enrollments.map((e) => [e.studentId, e.status]),
    );

    const students = studentIds.map((studentId) => {
      const user = userMap.get(studentId);
      const summary = summaryMap.get(studentId);
      const studentReports = data.reports.filter(
        (r) => r.studentId === studentId,
      );
      const studentScores = studentReports.filter(
        (r) => typeof r.scorePercent === 'number',
      );
      const avgScore =
        studentScores.length > 0
          ? Number(
              (
                studentScores.reduce(
                  (acc, r) => acc + Number(r.scorePercent),
                  0,
                ) / studentScores.length
              ).toFixed(1),
            )
          : summary?.averageScorePercent ?? null;

      const rawMastery = summary?.overallMasteryLevel ?? null;
      const masteryPercent =
        typeof rawMastery === 'number'
          ? Number((rawMastery <= 1 ? rawMastery * 100 : rawMastery).toFixed(1))
          : null;

      return {
        studentId,
        studentName: user
          ? `${user.firstName} ${user.lastName}`.trim()
          : `Student ${studentId.slice(0, 6)}`,
        enrollmentStatus: enrollmentStatusMap.get(studentId) ?? 'unknown',
        averageScorePercent: avgScore,
        masteryPercent,
        reportsCount: studentReports.length,
        attendedCount: studentReports.filter((r) =>
          ['attended', 'late'].includes(r.attendanceStatus),
        ).length,
        absentCount: studentReports.filter((r) =>
          ['absent', 'no_show'].includes(r.attendanceStatus),
        ).length,
      };
    });

    const missingDataNotes: string[] = [];
    if (totalLessons === 0) {
      missingDataNotes.push('No lessons found for this classroom in window.');
    }
    if (scoredReports.length === 0) {
      missingDataNotes.push('No scored lesson reports recorded yet.');
    }
    if (masteryValues.length === 0) {
      missingDataNotes.push('No subject mastery summaries computed yet.');
    }
    if (reportsMissingCount > 0) {
      missingDataNotes.push(
        `${reportsMissingCount} completed lesson(s) are missing a lesson report.`,
      );
    }

    return {
      classroomId: data.classroom.id,
      classroomName: data.classroom.name,
      subjectName: data.subjectName,
      primaryTeacherId: data.classroom.primaryTeacherId,
      classroomStatus: data.classroom.status,
      activeStudentCount: activeEnrollments.length,
      totalEnrollments: data.enrollments.length,
      totalLessons,
      completedLessons,
      completionRatePercent:
        totalLessons > 0
          ? Number(((completedLessons / totalLessons) * 100).toFixed(1))
          : null,
      reportsSubmittedCount,
      reportsDraftCount,
      reportsMissingCount,
      averageScorePercent,
      attendanceRatePercent,
      averageMasteryPercent,
      students,
      missingDataNotes,
    };
  }
}
