export interface LearningTrendBucketDto {
  weekStartIso: string;
  lessonsScheduled: number;
  lessonsCompleted: number;
  reportsTotal: number;
  reportsSubmitted: number;
  averageScorePercent: number | null;
  attendanceRatePercent: number | null;
}

export interface LearningTrendsDto {
  orgId: string;
  classroomId: string | null;
  studentId: string | null;
  weeks: number;
  trendDirection: 'improving' | 'stable' | 'declining' | 'insufficient_data';
  scoreDeltaPercent: number | null;
  overallAverageScorePercent: number | null;
  overallAttendanceRatePercent: number | null;
  buckets: LearningTrendBucketDto[];
  missingDataNotes: string[];
}
