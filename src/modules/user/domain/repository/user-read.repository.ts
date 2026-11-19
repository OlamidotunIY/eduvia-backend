export interface ParentStudentReadData {
  profiles: Array<{
    id: string;
    dateOfBirth: Date;
    gradeLevel: string | null;
    countryCode: string;
    timezone: string;
    createdAt: Date;
  }>;
  users: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    username: string | null;
    image: string | null;
  }>;
  enrollments: Array<{
    studentId: string;
    classroom: {
      name: string;
      subjectId: string;
    };
  }>;
  summaries: Array<{
    studentId: string;
    totalLessonsAttended: number;
    totalLessonsMissed: number;
    averageScorePercent: number | null;
  }>;
  subjects: Array<{
    id: string;
    name: string;
  }>;
}

export abstract class IUserReadRepository {
  abstract findParentStudentsReadData(
    parentUserId: string,
  ): Promise<ParentStudentReadData | null>;
}
