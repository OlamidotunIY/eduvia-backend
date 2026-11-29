import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { DeleteClassroomCommand } from './delete-classroom.command';
import {
  ClassroomInvariantError,
  ClassroomNotFoundError,
  ClassroomStatus,
  IClassroomRepository,
  ILessonRepository,
} from '../../../domain';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(DeleteClassroomCommand)
export class DeleteClassroomHandler
  implements ICommandHandler<DeleteClassroomCommand, { success: boolean }>
{
  constructor(
    private readonly classroomRepository: IClassroomRepository,
    @Optional() private readonly lessonRepository?: ILessonRepository,
  ) {}

  async execute(command: DeleteClassroomCommand): Promise<{ success: boolean }> {
    const { payload } = command;
    const classroom = await this.classroomRepository.findById(payload.classroomId);
    if (!classroom || classroom.orgId !== payload.orgId) {
      throw new ClassroomNotFoundError();
    }
    assertClassroomTeacherOwnership(classroom, payload);
    if (classroom.status !== ClassroomStatus.CLOSED) {
      throw new ClassroomInvariantError(
        'Classroom must be closed before it can be deleted.',
      );
    }

    const lessons = this.lessonRepository
      ? await this.lessonRepository.findByClassroomId(
          payload.orgId,
          payload.classroomId,
        )
      : [];
    const lessonIds = lessons.map((lesson) => lesson.getId());

    classroom.delete(payload.correlationId, lessonIds);
    await this.classroomRepository.deleteAggregate(classroom);

    return { success: true };
  }
}
