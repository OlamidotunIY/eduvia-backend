import { Injectable } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { IUserReadRepository } from '../../../domain';
import { GetParentStudentsQuery } from './get-parent-students.query';

export interface ParentChildDto {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  username: string | null;
  dateOfBirth: string;
  gradeLevel: string;
  countryCode: string;
  timezone: string;
  avatarUrl: string;
  enrolledSubjects: string[];
  attendanceRate: number;
  completedLessonsCount: number;
  masteryPercentage: number;
  createdAt: string;
}

@Injectable()
@QueryHandler(GetParentStudentsQuery)
export class GetParentStudentsHandler
  implements IQueryHandler<GetParentStudentsQuery, ParentChildDto[]>
{
  constructor(private readonly userReadRepository: IUserReadRepository) {}

  async execute(query: GetParentStudentsQuery): Promise<ParentChildDto[]> {
    const data = await this.userReadRepository.findParentStudentsReadData(
      query.parentUserId,
    );

    if (!data || data.profiles.length === 0) {
      return [];
    }

    const userMap = new Map(data.users.map((u) => [u.id, u]));
    const subjectMap = new Map(data.subjects.map((s) => [s.id, s.name]));

    return data.profiles.map((profile) => {
      const user = userMap.get(profile.id);
      const childEnrollments = data.enrollments.filter(
        (e) => e.studentId === profile.id,
      );
      const enrolledSubjectNames = childEnrollments.map(
        (e) =>
          subjectMap.get(e.classroom.subjectId) ||
          e.classroom.name ||
          'General Studies',
      );

      const childSummaries = data.summaries.filter(
        (s) => s.studentId === profile.id,
      );
      const totalLessons = childSummaries.reduce(
        (acc, s) => acc + s.totalLessonsAttended + s.totalLessonsMissed,
        0,
      );
      const totalAttended = childSummaries.reduce(
        (acc, s) => acc + s.totalLessonsAttended,
        0,
      );
      const attendanceRate =
        totalLessons > 0 ? Math.round((totalAttended / totalLessons) * 100) : 100;

      const validScores = childSummaries
        .map((s) => s.averageScorePercent)
        .filter((v): v is number => v !== null && v !== undefined);
      const masteryPercentage =
        validScores.length > 0
          ? Math.round(
              validScores.reduce((a, b) => a + b, 0) / validScores.length,
            )
          : 75;

      return {
        id: profile.id,
        firstName: user?.firstName || 'Learner',
        lastName: user?.lastName || '',
        email: user?.email || '',
        username: user?.username || null,
        dateOfBirth: profile.dateOfBirth.toISOString().split('T')[0],
        gradeLevel: profile.gradeLevel || 'Standard Grade',
        countryCode: profile.countryCode,
        timezone: profile.timezone,
        avatarUrl: user?.image || '',
        enrolledSubjects:
          enrolledSubjectNames.length > 0
            ? enrolledSubjectNames
            : ['Foundation Track'],
        attendanceRate,
        completedLessonsCount: totalAttended,
        masteryPercentage,
        createdAt: profile.createdAt.toISOString(),
      };
    });
  }
}
