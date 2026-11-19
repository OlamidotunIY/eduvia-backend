import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { CloseClassroomCommand } from './close-classroom.command';
import { ClassroomNotFoundError, IClassroomRepository } from '../../../domain';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(CloseClassroomCommand)
export class CloseClassroomHandler
  implements ICommandHandler<CloseClassroomCommand, { success: boolean }>
{
  constructor(private readonly classroomRepository: IClassroomRepository) {}

  async execute(command: CloseClassroomCommand): Promise<{ success: boolean }> {
    const { payload } = command;
    const classroom = await this.classroomRepository.findById(payload.classroomId);
    if (!classroom || classroom.orgId !== payload.orgId) {
      throw new ClassroomNotFoundError();
    }
    assertClassroomTeacherOwnership(classroom, payload);

    classroom.close(payload.correlationId);
    await this.classroomRepository.save(classroom);

    return { success: true };
  }
}
