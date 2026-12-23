import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  AuthVerificationCreatedEvent,
  LessonCancelledEvent,
  LessonReportSubmittedEvent,
  LessonScheduledEvent,
  NotificationCreatedEvent,
  OrganizationInvitationSentEvent,
  ReportAiDraftReadyEvent,
  SubscriptionPaymentFailedEvent,
  TeacherApplicationOutcomeNotificationRequestedEvent,
  TeacherApplicationReceivedEvent,
} from '../events';
import { DispatchNotificationCommand } from '../../../application/commands';
import { GetUnreadNotificationCountQuery } from '../../../application/queries';
import { NotificationsGateway } from '../../../presentation/gateways/notifications.gateway';

@Processor('notification-events')
@Injectable()
export class NotificationEventProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationEventProcessor.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly notificationsGateway: NotificationsGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name } = job;
    this.logger.log(`Processing notification domain event: ${name} (id: ${job.id})`);
    const payload = job.data?.payload ?? job.data;

    // Realtime notification broadcast if it is a user notification
    if (name === NotificationCreatedEvent.eventName && payload?.recipientId) {
      this.notificationsGateway.sendToUser(payload.recipientId, payload);
      try {
        const result = await this.queryBus.execute<{ unreadCount: number }>(
          new GetUnreadNotificationCountQuery(payload.recipientId),
        );
        this.notificationsGateway.updateUnreadCount(
          payload.recipientId,
          result?.unreadCount ?? 0,
        );
      } catch {
        // Non-fatal
      }
    }

    switch (name) {
      case NotificationCreatedEvent.eventName:
      case AuthVerificationCreatedEvent.eventName:
      case TeacherApplicationReceivedEvent.eventName:
      case TeacherApplicationOutcomeNotificationRequestedEvent.eventName:
      case OrganizationInvitationSentEvent.eventName:
      case LessonReportSubmittedEvent.eventName:
      case ReportAiDraftReadyEvent.eventName:
      case LessonScheduledEvent.eventName:
      case LessonCancelledEvent.eventName:
      case SubscriptionPaymentFailedEvent.eventName:
        await this.commandBus.execute(
          new DispatchNotificationCommand({
            type: name,
            data: payload,
            correlationId: job.data?.correlationId ?? job.id,
          }),
        );
        return;

      default:
        this.logger.debug(
          `Unhandled event '${name}' in NotificationEventProcessor`,
        );
    }
  }
}
