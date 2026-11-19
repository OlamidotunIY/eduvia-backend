import { ForbiddenException } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CreateClassroomCommand } from './create-classroom.command';
import { CreateClassroomResult } from './create-classroom.result';
import {
  Classroom,
  IClassroomRepository,
  RecurrencePattern,
} from '../../../domain';
import { ClassroomLessonMaterializer } from '../../services/classroom-lesson-materializer.service';

@CommandHandler(CreateClassroomCommand)
export class CreateClassroomHandler implements ICommandHandler<
  CreateClassroomCommand,
  CreateClassroomResult
> {
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    private readonly materializer: ClassroomLessonMaterializer,
  ) {}

  async execute(
    command: CreateClassroomCommand,
  ): Promise<CreateClassroomResult> {
    const { payload } = command;

    if (
      payload.enforceTeacherOwnership &&
      (!payload.actorUserId || payload.primaryTeacherId !== payload.actorUserId)
    ) {
      throw new ForbiddenException(
        'You can only create classrooms where you are the primary teacher',
      );
    }

    const recurrence = RecurrencePattern.create({
      daysOfWeek: payload.recurrenceDaysOfWeek,
      startTime: payload.recurrenceStartTime,
      timezone: payload.recurrenceTimezone,
      intervalWeeks: payload.recurrenceIntervalWeeks ?? 1,
      effectiveFrom: payload.recurrenceEffectiveFrom,
      effectiveUntil: payload.recurrenceEffectiveUntil,
    });

    const classroom = Classroom.create({
      orgId: payload.orgId,
      name: payload.name,
      subjectId: payload.subjectId,
      primaryTeacherId: payload.primaryTeacherId,
      lessonDurationMins: payload.lessonDurationMins,
      maxStudents: payload.maxStudents ?? 1,
      recurrence,
      correlationId: payload.correlationId,
    });

    await this.classroomRepository.save(classroom);

    // Materialize eight-week horizon of occurrences synchronously on creation
    await this.materializer.materializeClassroom(classroom, {
      horizonWeeks: 8,
    });

    return {
      id: classroom.id.value,
    };
  }
}
