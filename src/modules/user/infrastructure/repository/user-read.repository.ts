import { Injectable } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import { IUserReadRepository, ParentStudentReadData } from '../../domain';

@Injectable()
export class PrismaUserReadRepository implements IUserReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findParentStudentsReadData(
    parentUserId: string,
  ): Promise<ParentStudentReadData | null> {
    const parent = await this.prisma.parentProfile.findUnique({
      where: { userId: parentUserId },
    });

    if (!parent) {
      return null;
    }

    const profiles = await this.prisma.studentProfile.findMany({
      where: { parentId: parent.id },
      orderBy: { createdAt: 'desc' },
    });

    if (profiles.length === 0) {
      return {
        profiles: [],
        users: [],
        enrollments: [],
        summaries: [],
        subjects: [],
      };
    }

    const studentIds = profiles.map((p) => p.id);

    const [users, enrollments, summaries] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: studentIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          username: true,
          image: true,
        },
      }),
      this.prisma.studentEnrollment.findMany({
        where: { studentId: { in: studentIds }, status: 'active' },
        include: { classroom: { select: { name: true, subjectId: true } } },
      }),
      this.prisma.studentProgressSummary.findMany({
        where: { studentId: { in: studentIds } },
        select: {
          studentId: true,
          totalLessonsAttended: true,
          totalLessonsMissed: true,
          averageScorePercent: true,
        },
      }),
    ]);

    const subjectIds = [
      ...new Set(enrollments.map((e) => e.classroom.subjectId).filter(Boolean)),
    ];
    const subjects =
      subjectIds.length > 0
        ? await this.prisma.platformSubject.findMany({
            where: { id: { in: subjectIds } },
            select: { id: true, name: true },
          })
        : [];

    return {
      profiles,
      users,
      enrollments,
      summaries,
      subjects,
    };
  }
}
