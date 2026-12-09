export interface MissingReportLessonsReadData {
  orgSubjects: Array<{ id: string; name: string }>;
  lessons: Array<{
    id: string;
    classroomId: string;
    teacherId: string;
    scheduledAt: Date;
    durationMins: number;
    status: string;
    classroom: {
      id: string;
      name: string;
      subjectId: string;
      enrollments: Array<{ studentId: string }>;
    };
  }>;
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    image: string | null;
  }>;
}

export interface OrgAnalyticsSourceReadData {
  memberships: Array<{ userId: string; role: string }>;
  studentEnrollments: Array<{ studentId: string }>;
  lessonsThisMonth: Array<{
    status: string;
    teacherId: string;
    scheduledAt: Date;
  }>;
  lessonsLastMonth: Array<{
    status: string;
    scheduledAt: Date;
  }>;
  reportsThisMonth: Array<{
    teacherId: string;
    submittedAt: Date | null;
    createdAt: Date;
    scorePercent?: number | null;
    classroomId?: string;
  }>;
  teacherClassrooms?: Array<{
    classroomId: string;
    primaryTeacherId: string;
    activeEnrollmentsCount: number;
    totalEnrollmentsCount: number;
  }>;
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    image: string | null;
  }>;
  atRiskSummaries: Array<{
    studentId: string;
    averageScorePercent: number | null;
    lastLessonAt: Date | null;
  }>;
  studentUsers: Array<{
    id: string;
    firstName: string;
    lastName: string;
    image: string | null;
  }>;
  totalInvitations: number;
  registeredInvitations: number;
  engagedStudents: number;
}

export interface OrgReportsReadData {
  allReports: Array<{
    id: string;
    lessonId: string;
    classroomId: string;
    teacherId: string;
    studentId: string;
    status: string;
    attendanceStatus: string;
    overallRating: number | null;
    scorePercent: number | null;
    parentCanView: boolean;
    aiGeneratedSummary: string | null;
    teacherApprovedAiSummary: string | null;
    submittedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    _count: { comments: number };
  }>;
  orgClassrooms: Array<{ id: string; name: string; subjectId: string }>;
  orgSubjects: Array<{ id: string; name: string }>;
  pastLessons: Array<{ id: string }>;
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    image: string | null;
  }>;
  lessons: Array<{ id: string; scheduledAt: Date }>;
  extraClassrooms: Array<{ id: string; name: string; subjectId: string }>;
}

export interface OrgStudentsProgressReadData {
  orgClassrooms: Array<{ id: string; name: string; subjectId: string }>;
  orgSubjects: Array<{ id: string; name: string }>;
  enrollments: Array<{
    studentId: string;
    classroom: { id: string; name: string; subjectId: string } | null;
  }>;
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    image: string | null;
  }>;
  profiles: Array<{ id: string; gradeLevel: string | null }>;
  progressSummaries: Array<{
    studentId: string;
    totalLessonsAttended: number;
    totalLessonsMissed: number;
    totalAssessments: number;
    masteredTopicsCount: number;
    inProgressTopicsCount: number;
    notStartedTopicsCount: number;
    averageScorePercent: number | null;
    overallMasteryLevel: number | null;
    lastLessonAt: Date | null;
    lastUpdatedAt: Date;
  }>;
  submittedReports: Array<{
    studentId: string;
    scorePercent: number | null;
    attendanceStatus: string;
    submittedAt: Date | null;
    overallRating: number | null;
  }>;
}

export interface ClassroomPerformanceReadData {
  classroom: {
    id: string;
    orgId: string;
    name: string;
    subjectId: string;
    primaryTeacherId: string;
    status: string;
  } | null;
  subjectName: string | null;
  enrollments: Array<{ studentId: string; status: string }>;
  lessons: Array<{ id: string; status: string; scheduledAt: Date }>;
  reports: Array<{
    id: string;
    lessonId: string;
    studentId: string;
    status: string;
    attendanceStatus: string;
    scorePercent: number | null;
    overallRating: number | null;
    parentCanView: boolean;
    submittedAt: Date | null;
  }>;
  progressSummaries: Array<{
    studentId: string;
    averageScorePercent: number | null;
    overallMasteryLevel: number | null;
    totalLessonsAttended: number;
    totalLessonsMissed: number;
  }>;
  users: Array<{ id: string; firstName: string; lastName: string }>;
}

export interface LearningTrendsReadData {
  lessons: Array<{
    id: string;
    classroomId: string;
    teacherId: string;
    status: string;
    scheduledAt: Date;
  }>;
  reports: Array<{
    id: string;
    classroomId: string;
    teacherId: string;
    studentId: string;
    status: string;
    attendanceStatus: string;
    scorePercent: number | null;
    submittedAt: Date | null;
    createdAt: Date;
  }>;
}

export abstract class IProgressReadRepository {
  public abstract getMissingReportLessonsData(
    orgId: string,
    filters?: { classroomId?: string; teacherId?: string },
  ): Promise<MissingReportLessonsReadData>;

  public abstract getOrgAnalyticsSourceData(
    orgId: string,
    date: Date,
  ): Promise<OrgAnalyticsSourceReadData>;

  public abstract getOrgReportsData(orgId: string): Promise<OrgReportsReadData>;

  public abstract getOrgStudentsProgressData(
    orgId: string,
    filters?: { classroomId?: string; subjectId?: string },
  ): Promise<OrgStudentsProgressReadData>;

  public abstract getClassroomPerformanceData(
    orgId: string,
    classroomId: string,
    fromDate?: Date,
    toDate?: Date,
  ): Promise<ClassroomPerformanceReadData>;

  public abstract getLearningTrendsData(
    orgId: string,
    filters: {
      classroomId?: string;
      studentId?: string;
      teacherId?: string;
      since: Date;
    },
  ): Promise<LearningTrendsReadData>;
}
