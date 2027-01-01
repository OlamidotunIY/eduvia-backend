import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@modules/shared';
import { CreateNotificationCommand } from '../../../application/commands';
import { NotificationChannel, NotificationType } from '../../../domain';

/**
 * Checks upcoming SCHEDULED lessons every 5 minutes and persists/pushes
 * deduplicated 24-hour and 1-hour reminder notifications to teachers and
 * actively enrolled students.
 */
@Injectable()
export class LessonReminderScheduler {
  private readonly logger = new Logger(LessonReminderScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly commandBus: CommandBus,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleUpcomingLessonReminders(): Promise<void> {
    const now = Date.now();
    try {
      await Promise.all([
        this.dispatchWindow({
          type: NotificationType.lesson_reminder_24h,
          windowStart: new Date(now + 23 * 60 * 60 * 1000 + 50 * 60 * 1000),
          windowEnd: new Date(now + 24 * 60 * 60 * 1000 + 10 * 60 * 1000),
          title: 'Lesson tomorrow',
          bodyPrefix: 'Reminder: Your lesson for',
          bodySuffix: 'starts in about 24 hours.',
        }),
        this.dispatchWindow({
          type: NotificationType.lesson_reminder_1h,
          windowStart: new Date(now + 55 * 60 * 1000),
          windowEnd: new Date(now + 65 * 60 * 1000),
          title: 'Lesson starting soon',
          bodyPrefix: 'Reminder: Your lesson for',
          bodySuffix: 'starts in about 1 hour.',
        }),
      ]);
    } catch (err) {
      this.logger.error(
        `Failed to dispatch lesson reminders: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }
  }

  private async dispatchWindow(opts: {
    type: NotificationType;
    windowStart: Date;
    windowEnd: Date;
    title: string;
    bodyPrefix: string;
    bodySuffix: string;
  }): Promise<void> {
    const lessons = await this.prisma.lesson.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: {
          gte: opts.windowStart,
          lte: opts.windowEnd,
        },
      },
      select: {
        id: true,
        orgId: true,
        teacherId: true,
        coverTeacherId: true,
        scheduledAt: true,
        classroom: {
          select: {
            name: true,
            enrollments: {
              where: { status: 'active' },
              select: { studentId: true },
            },
          },
        },
      },
    });

    if (lessons.length === 0) return;

    const dedupeCutoff = new Date(Date.now() - 26 * 60 * 60 * 1000);
    let sent = 0;

    for (const lesson of lessons) {
      const recipients = new Set<string>();
      if (lesson.teacherId) recipients.add(lesson.teacherId);
      if (lesson.coverTeacherId) recipients.add(lesson.coverTeacherId);
      for (const enrollment of lesson.classroom?.enrollments ?? []) {
        if (enrollment.studentId) recipients.add(enrollment.studentId);
      }

      const className = lesson.classroom?.name ?? 'your classroom';
      const when = new Date(lesson.scheduledAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

      for (const recipientId of recipients) {
        const existing = await this.prisma.notification.findFirst({
          where: {
            recipientId,
            type: opts.type,
            createdAt: { gte: dedupeCutoff },
            data: {
              path: '$.lessonId',
              equals: lesson.id,
            },
          },
          select: { id: true },
        });
        if (existing) continue;

        await this.commandBus.execute(
          new CreateNotificationCommand(
            recipientId,
            opts.type,
            opts.title,
            `${opts.bodyPrefix} ${className} (${when}) ${opts.bodySuffix}`,
            {
              orgId: lesson.orgId,
              lessonId: lesson.id,
              subject: className,
            },
            NotificationChannel.all,
          ),
        );
        sent += 1;
      }
    }

    if (sent > 0) {
      this.logger.log(`Dispatched ${sent} ${opts.type} notification(s).`);
    }
  }
}
