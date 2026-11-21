export interface StudentClassroomPerformanceItemDto {
  studentId: string;
  studentName: string;
  enrollmentStatus: string;
  averageScorePercent: number | null;
  masteryPercent: number | null;
  reportsCount: number;
  attendedCount: number;
  absentCount: number;
}

export interface ClassroomPerformanceSummaryDto {
  classroomId: string;
  classroomName: string;
  subjectName: string | null;
  primaryTeacherId: string;
  classroomStatus: string;
  activeStudentCount: number;
  totalEnrollments: number;
  totalLessons: number;
  completedLessons: number;
  completionRatePercent: number | null;
  reportsSubmittedCount: number;
  reportsDraftCount: number;
  reportsMissingCount: number;
  averageScorePercent: number | null;
  attendanceRatePercent: number | null;
  averageMasteryPercent: number | null;
  students: StudentClassroomPerformanceItemDto[];
  missingDataNotes: string[];
}
