import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@modules/shared';

/**
 * Time-driven meeting-style Lesson Lifecycle Scheduler.
 * - Transitions SCHEDULED -> LIVE during [scheduledAt, scheduledEnd) ONLY if >= 1 active student is enrolled.
 * - After scheduledEnd, finalizes lessons based on enrollment & real attendance:
 *   - 0 active enrollments        -> NOT_HELD (NO_ENROLLED_STUDENTS)
 *   - Teacher + Student joined    -> COMPLETED
 *   - Teacher only joined         -> STUDENT_NO_SHOW
 *   - Student only joined         -> TEACHER_NO_SHOW
 *   - Neither joined              -> NOT_HELD (BOTH_ABSENT)
 */
@Injectable()
export class LessonLifecycleScheduler {
  private readonly logger = new Logger(LessonLifecycleScheduler.name);

  constructor(private readonly prisma: PrismaService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async reconcileLessonLifecycles(): Promise<void> {
    const now = new Date();
    try {
      const candidates = await this.prisma.lesson.findMany({
        where: {
          status: { in: ['SCHEDULED', 'LIVE'] },
          scheduledAt: { lte: now },
        },
        include: {
          classroom: {
            select: {
              status: true,
              _count: {
                select: {
                  enrollments: {
                    where: { status: 'active' },
                  },
                },
              },
            },
          },
        },
        take: 200,
      });

      for (const lesson of candidates) {
        const endMs =
          lesson.scheduledAt.getTime() + (lesson.durationMins || 60) * 60_000;
        const activeEnrollments = lesson.classroom._count.enrollments;

        // 1. Inside scheduled window: transition SCHEDULED -> LIVE only if classroom is active & has enrolled students
        if (now.getTime() < endMs) {
          if (
            lesson.status === 'SCHEDULED' &&
            lesson.classroom.status === 'active' &&
            activeEnrollments > 0
          ) {
            await this.prisma.lesson.update({
              where: { id: lesson.id },
              data: {
                status: 'LIVE',
                startedAt: lesson.startedAt ?? lesson.scheduledAt,
              },
            });
          }
          continue;
        }

        // 2. Past scheduled end window: finalize accurately based on enrollment & attendance
        if (activeEnrollments === 0) {
          await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: {
              status: 'NOT_HELD',
              notHeldReason: 'NO_ENROLLED_STUDENTS',
            },
          });
          continue;
        }

        const teacherJoined = Boolean(lesson.teacherJoinedAt);
        const studentJoined = Boolean(lesson.studentJoinedAt);

        if (teacherJoined && studentJoined) {
          await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: {
              status: 'COMPLETED',
              startedAt: lesson.startedAt ?? lesson.scheduledAt,
              completedAt: lesson.completedAt ?? new Date(endMs),
              notHeldReason: null,
            },
          });
        } else if (teacherJoined && !studentJoined) {
          await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: {
              status: 'STUDENT_NO_SHOW',
              noShowType: 'student',
              noShowAt: new Date(endMs),
              notHeldReason: 'STUDENT_NO_SHOW',
            },
          });
        } else if (!teacherJoined && studentJoined) {
          await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: {
              status: 'TEACHER_NO_SHOW',
              noShowType: 'teacher',
              noShowAt: new Date(endMs),
              notHeldReason: 'TEACHER_NO_SHOW',
            },
          });
        } else {
          await this.prisma.lesson.update({
            where: { id: lesson.id },
            data: {
              status: 'NOT_HELD',
              notHeldReason: 'BOTH_ABSENT',
            },
          });
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed reconciling lesson lifecycles: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
