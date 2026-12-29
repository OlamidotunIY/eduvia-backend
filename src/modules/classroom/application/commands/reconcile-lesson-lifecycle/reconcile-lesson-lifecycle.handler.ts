/**
 * Purpose: CQRS handler executing time- and attendance-driven lifecycle transitions on a Lesson aggregate.
 * Responsibilities: Loads Lesson, Classroom, and active enrollment count via repositories and delegates rules to Lesson.reconcileLifecycle().
 * Non-responsibilities: Does not schedule cron jobs or bypass aggregate domain events via raw Prisma updates.
 * Collaborators: ILessonRepository, IClassroomRepository, IStudentEnrollmentRepository, LessonLifecyclePolicy.
 */
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  ClassroomStatus,
  IClassroomRepository,
  ILessonRepository,
  IStudentEnrollmentRepository,
} from '../../../domain';
import { ReconcileLessonLifecycleCommand } from './reconcile-lesson-lifecycle.command';

export interface ReconcileLessonLifecycleResult {
  changed: boolean;
  status?: string;
}

@CommandHandler(ReconcileLessonLifecycleCommand)
export class ReconcileLessonLifecycleHandler
  implements
    ICommandHandler<
      ReconcileLessonLifecycleCommand,
      ReconcileLessonLifecycleResult
    >
{
  constructor(
    private readonly lessonRepository: ILessonRepository,
    private readonly classroomRepository: IClassroomRepository,
    private readonly enrollmentRepository: IStudentEnrollmentRepository,
  ) {}

  async execute(
    command: ReconcileLessonLifecycleCommand,
  ): Promise<ReconcileLessonLifecycleResult> {
    const { payload } = command;
    const lesson = await this.lessonRepository.findById(payload.lessonId);
    if (!lesson) {
      return { changed: false };
    }

    const classroom = await this.classroomRepository.findById(lesson.classroomId);
    const activeEnrollmentCount =
      await this.enrollmentRepository.countActiveByClassroomId(lesson.classroomId);

    const changed = lesson.reconcileLifecycle({
      now: payload.now ?? new Date(),
      classroomIsActive: classroom?.status === ClassroomStatus.ACTIVE,
      activeEnrollmentCount,
      correlationId: payload.correlationId,
    });

    if (changed) {
      await this.lessonRepository.save(lesson);
    }

    return { changed, status: lesson.status };
  }
}
