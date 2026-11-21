import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, Optional } from '@nestjs/common';
import { IClassroomQueryPort } from '@modules/shared';
import {
  Conversation,
  ConversationType,
  IConversationRepository,
} from '../../../domain';
import { SyncClassroomConversationCommand } from './sync-classroom-conversation.command';

@CommandHandler(SyncClassroomConversationCommand)
export class SyncClassroomConversationHandler
  implements ICommandHandler<SyncClassroomConversationCommand>
{
  private readonly logger = new Logger(SyncClassroomConversationHandler.name);

  constructor(
    private readonly conversationRepository: IConversationRepository,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
  ) {}

  async execute(command: SyncClassroomConversationCommand): Promise<void> {
    const { payload } = command;
    const { action, classroomId, correlationId } = payload;

    switch (action) {
      case 'created': {
        if (!classroomId || !payload.orgId) return;

        const existing = await this.conversationRepository.findByClassroomId(classroomId);
        if (existing) return;

        let teacherId = payload.teacherId;
        let subject = payload.name ?? null;

        if (!teacherId || !subject) {
          const classroom = await this.classroomQueryPort?.getClassroomById(classroomId);
          if (classroom) {
            teacherId = teacherId ?? classroom.primaryTeacherId;
            subject = subject ?? classroom.name;
          }
        }

        if (!teacherId) {
          this.logger.warn(
            `Cannot provision classroom chatroom for ${classroomId}: missing primary teacherId`,
          );
          return;
        }

        const conversation = Conversation.create(
          {
            orgId: payload.orgId,
            type: ConversationType.classroom_group,
            participants: [teacherId],
            classroomId,
            subject,
          },
          correlationId,
        );

        await this.conversationRepository.save(conversation);
        return;
      }

      case 'student_enrolled': {
        if (!classroomId || !payload.studentId) return;

        const existing = await this.conversationRepository.findByClassroomId(classroomId);
        if (existing) {
          existing.addParticipant(payload.studentId);
          await this.conversationRepository.save(existing);
          return;
        }

        const classroom = await this.classroomQueryPort?.getClassroomById(classroomId);
        if (!classroom) {
          this.logger.warn(
            `No classroom conversation or classroom found for ${classroomId} during student enrollment sync`,
          );
          return;
        }

        const participants = Array.from(
          new Set([classroom.primaryTeacherId, payload.studentId]),
        );
        const conversation = Conversation.create(
          {
            orgId: payload.orgId ?? classroom.orgId,
            type: ConversationType.classroom_group,
            participants,
            classroomId,
            subject: classroom.name,
          },
          correlationId,
        );

        await this.conversationRepository.save(conversation);
        return;
      }

      case 'student_removed': {
        if (!classroomId || !payload.studentId) return;

        const conversation = await this.conversationRepository.findByClassroomId(classroomId);
        if (!conversation) return;

        conversation.removeParticipant(payload.studentId);
        await this.conversationRepository.save(conversation);
        return;
      }

      case 'teacher_changed': {
        if (!classroomId || !payload.newTeacherId) return;

        const conversation = await this.conversationRepository.findByClassroomId(classroomId);
        if (!conversation) return;

        if (payload.oldTeacherId && payload.oldTeacherId !== payload.newTeacherId) {
          conversation.removeParticipant(payload.oldTeacherId);
        }
        conversation.addParticipant(payload.newTeacherId);
        await this.conversationRepository.save(conversation);
        return;
      }

      case 'closed': {
        if (!classroomId) return;

        const conversation = await this.conversationRepository.findByClassroomId(classroomId);
        if (!conversation) return;

        conversation.close('system-classroom-closed', correlationId);
        await this.conversationRepository.save(conversation);
        return;
      }

      case 'deleted': {
        if (!classroomId) return;
        await this.conversationRepository.deleteByClassroomId(classroomId);
        return;
      }
    }
  }
}
