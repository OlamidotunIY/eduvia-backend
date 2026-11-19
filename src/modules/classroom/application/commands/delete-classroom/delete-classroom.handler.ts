import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { DeleteClassroomCommand } from './delete-classroom.command';
import { ClassroomNotFoundError, IClassroomRepository } from '../../../domain';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(DeleteClassroomCommand)
export class DeleteClassroomHandler
  implements ICommandHandler<DeleteClassroomCommand, { success: boolean }>
{
  constructor(private readonly classroomRepository: IClassroomRepository) {}

  async execute(command: DeleteClassroomCommand): Promise<{ success: boolean }> {
    const { payload } = command;
    const classroom = await this.classroomRepository.findById(payload.classroomId);
    if (!classroom || classroom.orgId !== payload.orgId) {
      throw new ClassroomNotFoundError();
    }
    assertClassroomTeacherOwnership(classroom, payload);

    classroom.delete(payload.correlationId);
    await this.classroomRepository.deleteAggregate(classroom);

    return { success: true };
  }
}
