import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ChatGateway } from '../../../presentation/gateways/chat.gateway';
import {
  ClassroomClosedEvent,
  ClassroomCreatedEvent,
  ClassroomDeletedEvent,
  ClassroomTeacherChangedEvent,
  ConversationClosedEvent,
  ConversationCreatedEvent,
  ConversationReopenedEvent,
  MessageReactionUpdatedEvent,
  MessageSentEvent,
  MessagesStatusUpdatedEvent,
  StudentEnrolledInClassroomEvent,
  StudentRemovedFromClassroomEvent,
} from '../events';
import { SyncClassroomConversationCommand } from '../../../application/commands';

@Processor('messaging-events')
@Injectable()
export class MessagingEventProcessor extends WorkerHost {
  private readonly logger = new Logger(MessagingEventProcessor.name);

  constructor(
    private readonly commandBus: CommandBus,
    @Optional()
    private readonly chatGateway?: ChatGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name, data } = job;
    const correlationId = data?.correlationId;

    switch (name) {
      case MessageSentEvent.eventName: {
        const payload = data.payload as MessageSentEvent['payload'];
        if (payload?.conversationId && payload?.messageId) {
          this.chatGateway?.broadcastMessage(payload.conversationId, {
            id: payload.messageId,
            conversationId: payload.conversationId,
            senderId: payload.senderId,
            content: payload.content,
            attachmentUrl: payload.attachmentUrl ?? null,
            attachments: payload.attachments ?? [],
            reactions: {},
            status: 'sent',
            sentAt: payload.sentAt,
          });
        }
        return;
      }

      case MessageReactionUpdatedEvent.eventName: {
        const payload = data.payload as MessageReactionUpdatedEvent['payload'];
        if (payload?.conversationId && payload?.messageId) {
          this.chatGateway?.broadcastMessageReaction(payload.conversationId, {
            conversationId: payload.conversationId,
            messageId: payload.messageId,
            reactions: payload.reactions ?? {},
          });
        }
        return;
      }

      case MessagesStatusUpdatedEvent.eventName: {
        const payload = data.payload as MessagesStatusUpdatedEvent['payload'];
        if (payload?.conversationId && Array.isArray(payload?.messageIds)) {
          this.chatGateway?.broadcastMessageStatus(payload.conversationId, {
            conversationId: payload.conversationId,
            messageIds: payload.messageIds,
            status: payload.status,
            updatedAt: payload.updatedAt,
          });
        }
        return;
      }

      case ClassroomCreatedEvent.eventName: {
        const payload = data.payload as ClassroomCreatedEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'created',
            classroomId: payload.classroomId,
            orgId: payload.orgId,
            teacherId: payload.teacherId,
            name: payload.name,
            correlationId,
          }),
        );
        return;
      }

      case StudentEnrolledInClassroomEvent.eventName: {
        const payload = data.payload as StudentEnrolledInClassroomEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'student_enrolled',
            classroomId: payload.classroomId,
            studentId: payload.studentId,
            orgId: payload.orgId,
            correlationId,
          }),
        );
        return;
      }

      case StudentRemovedFromClassroomEvent.eventName: {
        const payload = data.payload as StudentRemovedFromClassroomEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'student_removed',
            classroomId: payload.classroomId,
            studentId: payload.studentId,
            correlationId,
          }),
        );
        return;
      }

      case ClassroomTeacherChangedEvent.eventName: {
        const payload = data.payload as ClassroomTeacherChangedEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'teacher_changed',
            classroomId: payload.classroomId,
            oldTeacherId: payload.oldTeacherId,
            newTeacherId: payload.newTeacherId,
            correlationId,
          }),
        );
        return;
      }

      case ClassroomClosedEvent.eventName: {
        const payload = data.payload as ClassroomClosedEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'closed',
            classroomId: payload.classroomId,
            correlationId,
          }),
        );
        return;
      }

      case ClassroomDeletedEvent.eventName: {
        const payload = data.payload as ClassroomDeletedEvent['payload'];
        await this.commandBus.execute(
          new SyncClassroomConversationCommand({
            action: 'deleted',
            classroomId: payload.classroomId,
            correlationId,
          }),
        );
        return;
      }

      case ConversationCreatedEvent.eventName:
      case ConversationClosedEvent.eventName:
      case ConversationReopenedEvent.eventName: {
        this.logger.debug(`Processed messaging lifecycle event '${name}'`);
        return;
      }

      default:
        this.logger.debug(`Unhandled event '${name}' in MessagingEventProcessor`);
    }
  }
}
