import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CloseClassroomCommand } from './close-classroom.command';
import {
  ClassroomNotFoundError,
  IClassroomRepository,
  ILessonRepository,
  LessonStatus,
} from '../../../domain';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(CloseClassroomCommand)
export class CloseClassroomHandler
  implements ICommandHandler<CloseClassroomCommand, { success: boolean }>
{
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    @Optional() private readonly lessonRepository?: ILessonRepository,
  ) {}

  async execute(command: CloseClassroomCommand): Promise<{ success: boolean }> {
    const { payload } = command;
    const classroom = await this.classroomRepository.findById(payload.classroomId);
    if (!classroom || classroom.orgId !== payload.orgId) {
      throw new ClassroomNotFoundError();
    }
    assertClassroomTeacherOwnership(classroom, payload);

    classroom.close(payload.correlationId);
    await this.classroomRepository.save(classroom);

    // Cancel all unstarted/upcoming scheduled lessons while preserving past completed/reported lessons and boards
    if (this.lessonRepository) {
      const lessons = await this.lessonRepository.findByClassroomId(
        payload.orgId,
        payload.classroomId,
      );
      const cancelledBy = payload.actorUserId ?? classroom.primaryTeacherId;
      for (const lesson of lessons) {
        if (
          lesson.status === LessonStatus.PENDING ||
          lesson.status === LessonStatus.SCHEDULED
        ) {
          lesson.cancel('Classroom closed', cancelledBy, payload.correlationId);
          await this.lessonRepository.save(lesson);
        }
      }
    }

    return { success: true };
  }
}
