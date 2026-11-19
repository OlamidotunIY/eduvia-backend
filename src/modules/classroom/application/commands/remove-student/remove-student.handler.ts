import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
import { RemoveStudentCommand } from './remove-student.command';
import {
  ClassroomNotFoundError,
  IClassroomRepository,
  IStudentEnrollmentRepository,
  StudentEnrollmentNotFoundError,
} from '../../../domain';
import { assertClassroomTeacherOwnership } from '../teacher-ownership.util';

@CommandHandler(RemoveStudentCommand)
export class RemoveStudentHandler
  implements ICommandHandler<RemoveStudentCommand, { success: boolean }>
{
  constructor(
    private readonly enrollmentRepository: IStudentEnrollmentRepository,
    private readonly prisma: PrismaService,
    @Optional() private readonly classroomRepository?: IClassroomRepository,
  ) {}

  async execute(command: RemoveStudentCommand): Promise<{ success: boolean }> {
    const { payload } = command;
    if (payload.enforceTeacherOwnership) {
      const classroom = await this.classroomRepository?.findById(
        payload.classroomId,
      );
      if (!classroom || classroom.orgId !== payload.orgId) {
        throw new ClassroomNotFoundError();
      }
      assertClassroomTeacherOwnership(classroom, payload);
    }

    const enrollment = await this.enrollmentRepository.findByClassroomAndStudent(
      payload.classroomId,
      payload.studentId,
    );
    if (!enrollment || enrollment.orgId !== payload.orgId) {
      throw new StudentEnrollmentNotFoundError();
    }

    enrollment.remove(payload.correlationId);
    await this.enrollmentRepository.save(enrollment);

    try {
      const conversation = await this.prisma.conversation.findFirst({
        where: { classroomId: payload.classroomId },
      });
      if (conversation) {
        const participants = Array.isArray(conversation.participants)
          ? (conversation.participants as string[]).filter(
              (id) => id !== payload.studentId,
            )
          : [];
        await this.prisma.conversation.update({
          where: { id: conversation.id },
          data: { participants },
        });
      }
    } catch {
      // Non-blocking
    }

    return { success: true };
  }
}
