import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { IClassroomQueryPort } from '@modules/shared';
import {
  Conversation,
  ConversationType,
  IConversationRepository,
} from '../../../domain';
import { ChatGateway } from '../../../presentation/gateways/chat.gateway';

@Processor('messaging-events')
@Injectable()
export class MessagingEventProcessor extends WorkerHost {
  private readonly logger = new Logger(MessagingEventProcessor.name);

  constructor(
    private readonly conversationRepository: IConversationRepository,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
    @Optional()
    private readonly chatGateway?: ChatGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name, data } = job;
    const payload = data?.payload || {};
    const correlationId = data?.correlationId;

    switch (name) {
      case 'MessageSentEvent':
        this.chatGateway?.broadcastMessage(payload.conversationId, {
          id: payload.messageId,
          conversationId: payload.conversationId,
          senderId: payload.senderId,
          content: payload.content,
          attachmentUrl: payload.attachmentUrl ?? null,
          sentAt: payload.sentAt,
        });
        return;

      case 'ClassroomCreatedEvent':
        await this.handleClassroomCreated(payload, correlationId);
        return;

      case 'StudentEnrolledInClassroomEvent':
        await this.handleStudentEnrolled(payload, correlationId);
        return;

      case 'StudentRemovedFromClassroomEvent':
        await this.handleStudentRemoved(payload);
        return;

      case 'ClassroomTeacherChangedEvent':
        await this.handleTeacherChanged(payload);
        return;

      case 'ClassroomClosedEvent':
        await this.handleClassroomClosed(payload, correlationId);
        return;

      case 'ClassroomDeletedEvent':
        if (payload.classroomId) {
          await this.conversationRepository.deleteByClassroomId(payload.classroomId);
        }
        return;

      case 'ConversationCreatedEvent':
      case 'ConversationClosedEvent':
      case 'ConversationReopenedEvent':
        this.logger.debug(`Processed messaging lifecycle event '${name}'`);
        return;

      default:
        this.logger.debug(`Unhandled event '${name}' in MessagingEventProcessor`);
    }
  }

  private async handleClassroomCreated(
    payload: {
      classroomId?: string;
      orgId?: string;
      teacherId?: string;
      name?: string;
    },
    correlationId?: string,
  ): Promise<void> {
    if (!payload.classroomId || !payload.orgId) return;

    const existing = await this.conversationRepository.findByClassroomId(payload.classroomId);
    if (existing) return;

    let teacherId = payload.teacherId;
    let subject = payload.name ?? null;

    if (!teacherId || !subject) {
      const classroom = await this.classroomQueryPort?.getClassroomById(payload.classroomId);
      if (classroom) {
        teacherId = teacherId ?? classroom.primaryTeacherId;
        subject = subject ?? classroom.name;
      }
    }

    if (!teacherId) {
      this.logger.warn(
        `Cannot provision classroom chatroom for ${payload.classroomId}: missing primary teacherId`,
      );
      return;
    }

    const conversation = Conversation.create(
      {
        orgId: payload.orgId,
        type: ConversationType.classroom_group,
        participants: [teacherId],
        classroomId: payload.classroomId,
        subject,
      },
      correlationId,
    );

    await this.conversationRepository.save(conversation);
  }

  private async handleStudentEnrolled(
    payload: { classroomId?: string; studentId?: string; orgId?: string },
    correlationId?: string,
  ): Promise<void> {
    if (!payload.classroomId || !payload.studentId) return;

    const existing = await this.conversationRepository.findByClassroomId(payload.classroomId);
    if (existing) {
      existing.addParticipant(payload.studentId);
      await this.conversationRepository.save(existing);
      return;
    }

    const classroom = await this.classroomQueryPort?.getClassroomById(payload.classroomId);
    if (!classroom) {
      this.logger.warn(
        `No classroom conversation or classroom found for ${payload.classroomId} during StudentEnrolledInClassroomEvent`,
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
        classroomId: payload.classroomId,
        subject: classroom.name,
      },
      correlationId,
    );

    await this.conversationRepository.save(conversation);
  }

  private async handleStudentRemoved(payload: {
    classroomId?: string;
    studentId?: string;
  }): Promise<void> {
    if (!payload.classroomId || !payload.studentId) return;

    const conversation = await this.conversationRepository.findByClassroomId(payload.classroomId);
    if (!conversation) return;

    conversation.removeParticipant(payload.studentId);
    await this.conversationRepository.save(conversation);
  }

  private async handleTeacherChanged(payload: {
    classroomId?: string;
    oldTeacherId?: string;
    newTeacherId?: string;
  }): Promise<void> {
    if (!payload.classroomId || !payload.newTeacherId) return;

    const conversation = await this.conversationRepository.findByClassroomId(payload.classroomId);
    if (!conversation) return;

    if (payload.oldTeacherId && payload.oldTeacherId !== payload.newTeacherId) {
      conversation.removeParticipant(payload.oldTeacherId);
    }
    conversation.addParticipant(payload.newTeacherId);
    await this.conversationRepository.save(conversation);
  }

  private async handleClassroomClosed(
    payload: { classroomId?: string },
    correlationId?: string,
  ): Promise<void> {
    if (!payload.classroomId) return;

    const conversation = await this.conversationRepository.findByClassroomId(payload.classroomId);
    if (!conversation) return;

    conversation.close('system-classroom-closed', correlationId);
    await this.conversationRepository.save(conversation);
  }
}
