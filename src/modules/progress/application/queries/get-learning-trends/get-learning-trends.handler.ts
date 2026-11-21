import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IProgressReadRepository } from '../../../domain';
import { GetLearningTrendsQuery } from './get-learning-trends.query';
import { LearningTrendBucketDto, LearningTrendsDto } from './learning-trends.dto';

function startOfUtcWeekIso(date: Date): string {
  const utc = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = utc.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  utc.setUTCDate(utc.getUTCDate() + diffToMonday);
  return utc.toISOString().slice(0, 10);
}

@QueryHandler(GetLearningTrendsQuery)
export class GetLearningTrendsHandler
  implements IQueryHandler<GetLearningTrendsQuery, LearningTrendsDto>
{
  constructor(private readonly progressReadRepo: IProgressReadRepository) {}

  public async execute(
    query: GetLearningTrendsQuery,
  ): Promise<LearningTrendsDto> {
    const weeks = Math.min(Math.max(Number(query.options?.weeks ?? 8), 1), 26);
    const since = new Date(Date.now() - weeks * 7 * 24 * 60 * 60 * 1000);

    const data = await this.progressReadRepo.getLearningTrendsData(query.orgId, {
      classroomId: query.options?.classroomId,
      studentId: query.options?.studentId,
      teacherId: query.options?.teacherId,
      since,
    });

    const weekMap = new Map<
      string,
      {
        lessonsScheduled: number;
        lessonsCompleted: number;
        reportsTotal: number;
        reportsSubmitted: number;
        scores: number[];
        attended: number;
      }
    >();

    const ensureWeek = (weekIso: string) => {
      let bucket = weekMap.get(weekIso);
      if (!bucket) {
        bucket = {
          lessonsScheduled: 0,
          lessonsCompleted: 0,
          reportsTotal: 0,
          reportsSubmitted: 0,
          scores: [],
          attended: 0,
        };
        weekMap.set(weekIso, bucket);
      }
      return bucket;
    };

    for (const lesson of data.lessons) {
      const bucket = ensureWeek(startOfUtcWeekIso(lesson.scheduledAt));
      bucket.lessonsScheduled += 1;
      if (['COMPLETED', 'REPORTED', 'ARCHIVED'].includes(lesson.status)) {
        bucket.lessonsCompleted += 1;
      }
    }

    for (const report of data.reports) {
      const refDate = report.submittedAt ?? report.createdAt;
      const bucket = ensureWeek(startOfUtcWeekIso(refDate));
      bucket.reportsTotal += 1;
      if (report.status === 'submitted') {
        bucket.reportsSubmitted += 1;
      }
      if (typeof report.scorePercent === 'number') {
        bucket.scores.push(Number(report.scorePercent));
      }
      if (['attended', 'late'].includes(report.attendanceStatus)) {
        bucket.attended += 1;
      }
    }

    const sortedWeeks = Array.from(weekMap.keys()).sort();
    const buckets: LearningTrendBucketDto[] = sortedWeeks.map((weekStartIso) => {
      const entry = weekMap.get(weekStartIso)!;
      const averageScorePercent =
        entry.scores.length > 0
          ? Number(
              (
                entry.scores.reduce((acc, s) => acc + s, 0) /
                entry.scores.length
              ).toFixed(1),
            )
          : null;
      const attendanceRatePercent =
        entry.reportsTotal > 0
          ? Number(((entry.attended / entry.reportsTotal) * 100).toFixed(1))
          : null;
      return {
        weekStartIso,
        lessonsScheduled: entry.lessonsScheduled,
        lessonsCompleted: entry.lessonsCompleted,
        reportsTotal: entry.reportsTotal,
        reportsSubmitted: entry.reportsSubmitted,
        averageScorePercent,
        attendanceRatePercent,
      };
    });

    const scoredBuckets = buckets.filter(
      (b) => typeof b.averageScorePercent === 'number',
    );
    let scoreDeltaPercent: number | null = null;
    let trendDirection: LearningTrendsDto['trendDirection'] =
      'insufficient_data';

    if (scoredBuckets.length >= 2) {
      const firstScore = scoredBuckets[0].averageScorePercent!;
      const latestScore = scoredBuckets[scoredBuckets.length - 1].averageScorePercent!;
      scoreDeltaPercent = Number((latestScore - firstScore).toFixed(1));
      if (scoreDeltaPercent >= 3) {
        trendDirection = 'improving';
      } else if (scoreDeltaPercent <= -3) {
        trendDirection = 'declining';
      } else {
        trendDirection = 'stable';
      }
    }

    const allScores = data.reports
      .map((r) => r.scorePercent)
      .filter((s): s is number => typeof s === 'number');
    const overallAverageScorePercent =
      allScores.length > 0
        ? Number(
            (allScores.reduce((acc, s) => acc + s, 0) / allScores.length).toFixed(
              1,
            ),
          )
        : null;

    const attendedTotal = data.reports.filter((r) =>
      ['attended', 'late'].includes(r.attendanceStatus),
    ).length;
    const overallAttendanceRatePercent =
      data.reports.length > 0
        ? Number(((attendedTotal / data.reports.length) * 100).toFixed(1))
        : null;

    const missingDataNotes: string[] = [];
    if (data.lessons.length === 0 && data.reports.length === 0) {
      missingDataNotes.push(
        `No lessons or lesson reports recorded in the past ${weeks} weeks.`,
      );
    } else if (scoredBuckets.length < 2) {
      missingDataNotes.push(
        'Fewer than two weeks contain scored reports; score trend delta cannot be computed.',
      );
    }

    return {
      orgId: query.orgId,
      classroomId: query.options?.classroomId ?? null,
      studentId: query.options?.studentId ?? null,
      weeks,
      trendDirection,
      scoreDeltaPercent,
      overallAverageScorePercent,
      overallAttendanceRatePercent,
      buckets,
      missingDataNotes,
    };
  }
}
