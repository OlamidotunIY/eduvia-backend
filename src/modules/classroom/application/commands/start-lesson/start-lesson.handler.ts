import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { StartLessonCommand } from './start-lesson.command';
import {
  ClassroomInvariantError,
  ClassroomStatus,
  IClassroomRepository,
  ILessonRepository,
  LessonNotFoundError,
} from '../../../domain';
import { assertLessonTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(StartLessonCommand)
export class StartLessonHandler
  implements ICommandHandler<StartLessonCommand, { success: boolean; meetLink: string | null }>
{
  constructor(
    private readonly lessonRepository: ILessonRepository,
    @Optional() private readonly classroomRepository?: IClassroomRepository,
  ) {}

  async execute(
    command: StartLessonCommand,
  ): Promise<{ success: boolean; meetLink: string | null }> {
    const { payload } = command;
    const lesson = await this.lessonRepository.findById(payload.lessonId);
    if (!lesson || lesson.orgId !== payload.orgId) {
      throw new LessonNotFoundError();
    }
    assertLessonTeacherOwnership(lesson, payload);

    if (this.classroomRepository) {
      const classroom = await this.classroomRepository.findById(
        lesson.classroomId,
      );
      if (classroom && classroom.status === ClassroomStatus.CLOSED) {
        throw new ClassroomInvariantError(
          'Cannot start a lesson in a closed classroom',
        );
      }
    }

    lesson.start(payload.correlationId);
    await this.lessonRepository.save(lesson);

    return {
      success: true,
      meetLink: lesson.meetLink,
    };
  }
}
