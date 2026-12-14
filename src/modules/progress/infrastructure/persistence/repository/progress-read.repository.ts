import { Injectable } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import {
  IProgressReadRepository,
  MissingReportLessonsReadData,
  OrgAnalyticsSourceReadData,
  OrgReportsReadData,
  OrgStudentsProgressReadData,
  ClassroomPerformanceReadData,
  LearningTrendsReadData,
} from '../../../domain';

@Injectable()
export class PrismaProgressReadRepository implements IProgressReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getMissingReportLessonsData(
    orgId: string,
    filters?: { classroomId?: string; teacherId?: string },
  ): Promise<MissingReportLessonsReadData> {
    const now = new Date();

    const [existingReports, orgSubjects] = await Promise.all([
      this.prisma.lessonReport.findMany({
        where: { orgId },
        select: { lessonId: true },
      }),
      this.prisma.organizationSubject.findMany({
        where: { orgId },
        select: { id: true, name: true },
      }),
    ]);

    const reportedLessonIds = existingReports.map((r) => r.lessonId);

    const lessons = await this.prisma.lesson.findMany({
      where: {
        orgId,
        ...(filters?.classroomId ? { classroomId: filters.classroomId } : {}),
        ...(filters?.teacherId ? { teacherId: filters.teacherId } : {}),
        ...(reportedLessonIds.length > 0
          ? { id: { notIn: reportedLessonIds } }
          : {}),
        // Only lessons that actually held (never flag NOT_HELD, NO_SHOW, or unenrolled SCHEDULED lessons)
        status: { in: ['COMPLETED', 'MARKING'] },
        classroom: {
          enrollments: {
            some: { status: 'active' },
          },
        },
      },
      include: {
        classroom: {
          select: {
            id: true,
            name: true,
            subjectId: true,
            enrollments: {
              where: { status: 'active' },
              select: { studentId: true },
            },
          },
        },
      },
      orderBy: { scheduledAt: 'desc' },
    });

    if (lessons.length === 0) {
      return { orgSubjects, lessons: [], users: [] };
    }

    const userIds = Array.from(
      new Set([
        ...lessons.map((l) => l.teacherId),
        ...lessons.flatMap((l) =>
          l.classroom.enrollments.map((e) => e.studentId),
        ),
      ]),
    );

    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        image: true,
      },
    });

    return { orgSubjects, lessons, users };
  }

  async getOrgAnalyticsSourceData(
    orgId: string,
    date: Date,
  ): Promise<OrgAnalyticsSourceReadData> {
    const memberships = await this.prisma.organizationMembership.findMany({
      where: { orgId, status: 'active' },
      select: { userId: true, role: true },
    });

    const teacherMemberships = memberships.filter((m) =>
      ['Teacher', 'LeadTeacher', 'TeachingAssistant'].includes(m.role),
    );

    const studentEnrollments = await this.prisma.studentEnrollment.findMany({
      where: { orgId, status: 'active' },
      select: { studentId: true },
    });

    const startOfThisMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const endOfThisMonth = new Date(
      date.getFullYear(),
      date.getMonth() + 1,
      0,
      23,
      59,
      59,
      999,
    );
    const startOfLastMonth = new Date(date.getFullYear(), date.getMonth() - 1, 1);
    const endOfLastMonth = new Date(
      date.getFullYear(),
      date.getMonth(),
      0,
      23,
      59,
      59,
      999,
    );

    const [lessonsThisMonth, lessonsLastMonth, reportsThisMonth] =
      await Promise.all([
        this.prisma.lesson.findMany({
          where: {
            orgId,
            scheduledAt: { gte: startOfThisMonth, lte: endOfThisMonth },
          },
          select: { status: true, teacherId: true, scheduledAt: true },
        }),
        this.prisma.lesson.findMany({
          where: {
            orgId,
            scheduledAt: { gte: startOfLastMonth, lte: endOfLastMonth },
          },
          select: { status: true, scheduledAt: true },
        }),
        this.prisma.lessonReport.findMany({
          where: {
            orgId,
            submittedAt: { not: null, gte: startOfThisMonth, lte: endOfThisMonth },
          },
          select: {
            teacherId: true,
            submittedAt: true,
            createdAt: true,
            scorePercent: true,
            classroomId: true,
          },
        }),
      ]);

    const classroomsRaw = await this.prisma.classroom.findMany({
      where: { orgId },
      select: {
        id: true,
        primaryTeacherId: true,
        enrollments: { select: { status: true } },
      },
    });
    const teacherClassrooms = classroomsRaw.map((cls) => ({
      classroomId: cls.id,
      primaryTeacherId: cls.primaryTeacherId,
      activeEnrollmentsCount: cls.enrollments.filter((e) => e.status === 'active')
        .length,
      totalEnrollmentsCount: cls.enrollments.length,
    }));

    const userIds = teacherMemberships.map((m) => m.userId);
    const users =
      userIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, firstName: true, lastName: true, image: true },
          })
        : [];

    const summaries = await this.prisma.studentProgressSummary.findMany({
      where: { orgId },
      orderBy: { averageScorePercent: 'asc' },
      take: 5,
      select: {
        studentId: true,
        averageScorePercent: true,
        lastLessonAt: true,
      },
    });

    const atRiskSummaries = summaries.filter(
      (s) =>
        (s.averageScorePercent !== null && s.averageScorePercent < 75) ||
        (s.lastLessonAt &&
          Date.now() - s.lastLessonAt.getTime() > 3 * 24 * 60 * 60 * 1000),
    );

    const studentUserIds = atRiskSummaries.map((s) => s.studentId);
    const studentUsers =
      studentUserIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: studentUserIds } },
            select: { id: true, firstName: true, lastName: true, image: true },
          })
        : [];

    const [totalInvitations, registeredInvitations, engagedStudents] =
      await Promise.all([
        this.prisma.organizationInvitation.count({ where: { orgId } }),
        this.prisma.organizationInvitation.count({
          where: { orgId, status: 'accepted' },
        }),
        this.prisma.studentEnrollment.count({
          where: {
            orgId,
            status: 'active',
            enrolledAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          },
        }),
      ]);

    return {
      memberships,
      studentEnrollments,
      lessonsThisMonth,
      lessonsLastMonth,
      reportsThisMonth,
      teacherClassrooms,
      users,
      atRiskSummaries,
      studentUsers,
      totalInvitations,
      registeredInvitations,
      engagedStudents,
    };
  }

  async getOrgReportsData(orgId: string): Promise<OrgReportsReadData> {
    const now = new Date();

    const [allReports, orgClassrooms, orgSubjects, pastLessons] =
      await Promise.all([
        this.prisma.lessonReport.findMany({
          where: { orgId },
          include: {
            _count: {
              select: { comments: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.classroom.findMany({
          where: { orgId, status: 'active' },
          select: { id: true, name: true, subjectId: true },
        }),
        this.prisma.organizationSubject.findMany({
          where: { orgId, isActive: true },
          select: { id: true, name: true },
        }),
        this.prisma.lesson.findMany({
          where: {
            orgId,
            status: { in: ['COMPLETED', 'MARKING'] },
            classroom: {
              enrollments: {
                some: { status: 'active' },
              },
            },
          },
          select: { id: true },
        }),
      ]);

    if (allReports.length === 0) {
      return {
        allReports: [],
        orgClassrooms,
        orgSubjects,
        pastLessons,
        users: [],
        lessons: [],
        extraClassrooms: [],
      };
    }

    const classroomIds = new Set(orgClassrooms.map((c) => c.id));
    const userIds = Array.from(
      new Set([
        ...allReports.map((r) => r.teacherId),
        ...allReports.map((r) => r.studentId),
      ]),
    );
    const lessonIds = Array.from(new Set(allReports.map((r) => r.lessonId)));
    const missingClassroomIds = Array.from(
      new Set(
        allReports
          .map((r) => r.classroomId)
          .filter((id) => !classroomIds.has(id)),
      ),
    );

    const [users, lessons, extraClassrooms] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          image: true,
        },
      }),
      this.prisma.lesson.findMany({
        where: { id: { in: lessonIds } },
        select: { id: true, scheduledAt: true },
      }),
      missingClassroomIds.length > 0
        ? this.prisma.classroom.findMany({
            where: { id: { in: missingClassroomIds } },
            select: { id: true, name: true, subjectId: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      allReports,
      orgClassrooms,
      orgSubjects,
      pastLessons,
      users,
      lessons,
      extraClassrooms,
    };
  }

  async getOrgStudentsProgressData(
    orgId: string,
    filters?: { classroomId?: string; subjectId?: string },
  ): Promise<OrgStudentsProgressReadData> {
    const [orgClassrooms, orgSubjects, enrollments] = await Promise.all([
      this.prisma.classroom.findMany({
        where: { orgId, status: 'active' },
        select: { id: true, name: true, subjectId: true },
      }),
      this.prisma.organizationSubject.findMany({
        where: { orgId, isActive: true },
        select: { id: true, name: true },
      }),
      this.prisma.studentEnrollment.findMany({
        where: {
          orgId,
          status: 'active',
          ...(filters?.classroomId ? { classroomId: filters.classroomId } : {}),
        },
        include: {
          classroom: {
            select: { id: true, name: true, subjectId: true },
          },
        },
      }),
    ]);

    const studentIds = Array.from(
      new Set(enrollments.map((e) => e.studentId)),
    );

    if (studentIds.length === 0) {
      return {
        orgClassrooms,
        orgSubjects,
        enrollments,
        users: [],
        profiles: [],
        progressSummaries: [],
        submittedReports: [],
      };
    }

    const [users, profiles, progressSummaries, submittedReports] =
      await Promise.all([
        this.prisma.user.findMany({
          where: { id: { in: studentIds } },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            image: true,
          },
        }),
        this.prisma.studentProfile.findMany({
          where: { id: { in: studentIds } },
          select: { id: true, gradeLevel: true },
        }),
        this.prisma.studentProgressSummary.findMany({
          where: {
            orgId,
            studentId: { in: studentIds },
            ...(filters?.subjectId ? { subjectId: filters.subjectId } : {}),
          },
        }),
        this.prisma.lessonReport.findMany({
          where: {
            orgId,
            studentId: { in: studentIds },
            status: 'submitted',
          },
          select: {
            studentId: true,
            scorePercent: true,
            attendanceStatus: true,
            submittedAt: true,
            overallRating: true,
          },
        }),
      ]);

    return {
      orgClassrooms,
      orgSubjects,
      enrollments,
      users,
      profiles,
      progressSummaries,
      submittedReports,
    };
  }

  async getClassroomPerformanceData(
    orgId: string,
    classroomId: string,
    fromDate?: Date,
    toDate?: Date,
  ): Promise<ClassroomPerformanceReadData> {
    const classroom = await this.prisma.classroom.findFirst({
      where: { id: classroomId, orgId },
      select: {
        id: true,
        orgId: true,
        name: true,
        subjectId: true,
        primaryTeacherId: true,
        status: true,
        subject: { select: { name: true } },
      },
    });
    if (!classroom) {
      return {
        classroom: null,
        subjectName: null,
        enrollments: [],
        lessons: [],
        reports: [],
        progressSummaries: [],
        users: [],
      };
    }

    const scheduledAtFilter: { gte?: Date; lte?: Date } | undefined =
      fromDate || toDate
        ? {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          }
        : undefined;

    const [enrollments, lessons, reports] = await Promise.all([
      this.prisma.studentEnrollment.findMany({
        where: { orgId, classroomId },
        select: { studentId: true, status: true },
      }),
      this.prisma.lesson.findMany({
        where: {
          orgId,
          classroomId,
          ...(scheduledAtFilter ? { scheduledAt: scheduledAtFilter } : {}),
        },
        select: { id: true, status: true, scheduledAt: true },
        orderBy: { scheduledAt: 'desc' },
      }),
      this.prisma.lessonReport.findMany({
        where: { orgId, classroomId },
        select: {
          id: true,
          lessonId: true,
          studentId: true,
          status: true,
          attendanceStatus: true,
          scorePercent: true,
          overallRating: true,
          parentCanView: true,
          submittedAt: true,
        },
      }),
    ]);

    const studentIds = Array.from(
      new Set([
        ...enrollments.map((e) => e.studentId),
        ...reports.map((r) => r.studentId),
      ]),
    );

    const [progressSummaries, users] =
      studentIds.length > 0
        ? await Promise.all([
            this.prisma.studentProgressSummary.findMany({
              where: {
                orgId,
                subjectId: classroom.subjectId,
                studentId: { in: studentIds },
              },
              select: {
                studentId: true,
                averageScorePercent: true,
                overallMasteryLevel: true,
                totalLessonsAttended: true,
                totalLessonsMissed: true,
              },
            }),
            this.prisma.user.findMany({
              where: { id: { in: studentIds } },
              select: { id: true, firstName: true, lastName: true },
            }),
          ])
        : [[], []];

    return {
      classroom: {
        id: classroom.id,
        orgId: classroom.orgId,
        name: classroom.name,
        subjectId: classroom.subjectId,
        primaryTeacherId: classroom.primaryTeacherId,
        status: classroom.status,
      },
      subjectName: classroom.subject?.name ?? null,
      enrollments,
      lessons,
      reports,
      progressSummaries,
      users,
    };
  }

  async getLearningTrendsData(
    orgId: string,
    filters: {
      classroomId?: string;
      studentId?: string;
      teacherId?: string;
      since: Date;
    },
  ): Promise<LearningTrendsReadData> {
    const [lessons, reports] = await Promise.all([
      this.prisma.lesson.findMany({
        where: {
          orgId,
          scheduledAt: { gte: filters.since },
          ...(filters.classroomId ? { classroomId: filters.classroomId } : {}),
          ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
        },
        select: {
          id: true,
          classroomId: true,
          teacherId: true,
          status: true,
          scheduledAt: true,
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      this.prisma.lessonReport.findMany({
        where: {
          orgId,
          createdAt: { gte: filters.since },
          ...(filters.classroomId ? { classroomId: filters.classroomId } : {}),
          ...(filters.studentId ? { studentId: filters.studentId } : {}),
          ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
        },
        select: {
          id: true,
          classroomId: true,
          teacherId: true,
          studentId: true,
          status: true,
          attendanceStatus: true,
          scorePercent: true,
          submittedAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return { lessons, reports };
  }
}
