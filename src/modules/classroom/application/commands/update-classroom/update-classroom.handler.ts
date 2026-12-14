import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { UpdateClassroomCommand } from './update-classroom.command';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';
import {
  ClassroomInvariantError,
  ClassroomNotFoundError,
  ClassroomStatus,
  IClassroomRepository,
  RecurrencePattern,
} from '../../../domain';
import { ClassroomLessonMaterializer } from '../../services/classroom-lesson-materializer.service';

@CommandHandler(UpdateClassroomCommand)
export class UpdateClassroomHandler implements ICommandHandler<
  UpdateClassroomCommand,
  { success: boolean }
> {
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    private readonly materializer: ClassroomLessonMaterializer,
  ) {}

  async execute(
    command: UpdateClassroomCommand,
  ): Promise<{ success: boolean }> {
    const { payload } = command;
    const classroom = await this.classroomRepository.findById(
      payload.classroomId,
    );
    if (!classroom || classroom.orgId !== payload.orgId) {
      throw new ClassroomNotFoundError();
    }
    if (classroom.status === ClassroomStatus.CLOSED) {
      throw new ClassroomInvariantError('Cannot update a closed classroom');
    }

    assertClassroomTeacherOwnership(classroom, payload);
    if (
      payload.enforceTeacherOwnership &&
      payload.primaryTeacherId &&
      payload.primaryTeacherId !== classroom.primaryTeacherId
    ) {
      throw new ForbiddenException(
        'You do not have permission to reassign primaryTeacherId',
      );
    }

    if (
      payload.primaryTeacherId &&
      payload.primaryTeacherId !== classroom.primaryTeacherId
    ) {
      classroom.changeTeacher(payload.primaryTeacherId, payload.correlationId);
    }

    classroom.update({
      name: payload.name,
      lessonDurationMins: payload.lessonDurationMins,
      maxStudents: payload.maxStudents,
    });

    const hasRecurrenceUpdate = [
      payload.recurrenceDaysOfWeek,
      payload.recurrenceStartTime,
      payload.recurrenceTimezone,
      payload.recurrenceIntervalWeeks,
      payload.recurrenceEffectiveFrom,
      payload.recurrenceEffectiveUntil,
    ].some((value) => value !== undefined);

    if (hasRecurrenceUpdate) {
      const existing = classroom.recurrence;
      const daysOfWeek =
        payload.recurrenceDaysOfWeek ??
        (existing ? [...existing.daysOfWeek] : undefined);
      const startTime = payload.recurrenceStartTime ?? existing?.startTime;
      const timezone = payload.recurrenceTimezone ?? existing?.timezone;
      const intervalWeeks =
        payload.recurrenceIntervalWeeks ?? existing?.intervalWeeks;
      const effectiveFrom =
        payload.recurrenceEffectiveFrom ?? existing?.effectiveFrom;
      const effectiveUntil =
        payload.recurrenceEffectiveUntil !== undefined
          ? payload.recurrenceEffectiveUntil
          : (existing?.effectiveUntil ?? null);

      if (
        daysOfWeek === undefined ||
        startTime === undefined ||
        timezone === undefined ||
        intervalWeeks === undefined ||
        effectiveFrom === undefined
      ) {
        throw new ClassroomInvariantError(
          'A recurrence update requires a complete recurrence pattern',
        );
      }
      classroom.updateRecurrence(
        RecurrencePattern.create({
          daysOfWeek,
          startTime,
          timezone,
          intervalWeeks,
          effectiveFrom,
          effectiveUntil,
        }),
        payload.correlationId,
      );
    }

    await this.classroomRepository.save(classroom);

    // Reconcile future occurrences if recurrence pattern changed
    if (hasRecurrenceUpdate) {
      await this.materializer.reconcileClassroomRecurrence(classroom, {
        horizonWeeks: 8,
      });
    }

    return { success: true };
  }
}
