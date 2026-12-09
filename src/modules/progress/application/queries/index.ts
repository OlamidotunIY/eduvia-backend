import { GetLessonReportHandler } from './get-lesson-report';
import { GetLessonReportByLessonHandler } from './get-lesson-report-by-lesson';
import { GetStudentProgressHandler } from './get-student-progress';
import { GetStudentLessonHistoryHandler } from './get-student-lesson-history';
import { GetOrgAnalyticsHandler } from './get-org-analytics';
import { GetStudentChurnRiskHandler } from './get-student-churn-risk';
import { GetTeacherPerformanceHandler } from './get-teacher-performance';
import { GetOrgStudentsProgressHandler } from './get-org-students-progress';
import { GetOrgReportsHandler } from './get-org-reports';
import { GetMissingReportLessonsHandler } from './get-missing-report-lessons';
import { GetClassroomPerformanceSummaryHandler } from './get-classroom-performance-summary';
import { GetLearningTrendsHandler } from './get-learning-trends';

export * from './get-lesson-report';
export * from './get-lesson-report-by-lesson';
export * from './get-student-progress';
export * from './get-student-lesson-history';
export * from './get-org-analytics';
export * from './get-student-churn-risk';
export * from './get-teacher-performance';
export * from './get-org-students-progress';
export * from './get-org-reports';
export * from './get-missing-report-lessons';
export * from './get-classroom-performance-summary';
export * from './get-learning-trends';

export const QUERY_HANDLERS = [
  GetLessonReportHandler,
  GetLessonReportByLessonHandler,
  GetStudentProgressHandler,
  GetStudentLessonHistoryHandler,
  GetOrgAnalyticsHandler,
  GetStudentChurnRiskHandler,
  GetTeacherPerformanceHandler,
  GetOrgStudentsProgressHandler,
  GetOrgReportsHandler,
  GetMissingReportLessonsHandler,
  GetClassroomPerformanceSummaryHandler,
  GetLearningTrendsHandler,
];
