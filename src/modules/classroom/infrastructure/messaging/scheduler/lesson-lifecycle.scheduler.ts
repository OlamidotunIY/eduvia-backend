/**
 * Purpose: Periodic scheduler dispatching ReconcileLessonLifecycleCommand for due lessons.
 * Responsibilities: Queries candidate SCHEDULED/LIVE lesson IDs whose scheduledAt <= now and dispatches aggregate commands via CommandBus.
 * Non-responsibilities: Never mutates lesson status directly with Prisma; all lifecycle transitions live in Lesson / LessonLifecyclePolicy.
 * Collaborators: PrismaService (read-only candidate lookup), CommandBus, ReconcileLessonLifecycleCommand.
 */
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '@modules/shared';
import { ReconcileLessonLifecycleCommand } from '../../../application/commands/reconcile-lesson-lifecycle';

@Injectable()
export class LessonLifecycleScheduler {
  private readonly logger = new Logger(LessonLifecycleScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly commandBus: CommandBus,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async reconcileLessonLifecycles(): Promise<void> {
    const now = new Date();
    try {
      const candidates = await this.prisma.lesson.findMany({
        where: {
          status: { in: ['SCHEDULED', 'LIVE'] },
          scheduledAt: { lte: now },
        },
        select: { id: true },
        take: 200,
      });

      for (const candidate of candidates) {
        await this.commandBus.execute(
          new ReconcileLessonLifecycleCommand({
            lessonId: candidate.id,
            now,
          }),
        );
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
