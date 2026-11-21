import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { DispatchNotificationCommand } from './dispatch-notification.command';
import {
  IDeviceTokenRepository,
  IEmailNotificationPort,
  INotificationRepository,
  IPushNotificationPort,
} from '../../../domain';

@CommandHandler(DispatchNotificationCommand)
export class DispatchNotificationHandler
  implements ICommandHandler<DispatchNotificationCommand, void>
{
  private readonly logger = new Logger(DispatchNotificationHandler.name);

  constructor(
    private readonly emailPort: IEmailNotificationPort,
    private readonly pushPort: IPushNotificationPort,
    private readonly deviceTokenRepository: IDeviceTokenRepository,
    private readonly notificationRepository: INotificationRepository,
  ) {}

  async execute(command: DispatchNotificationCommand): Promise<void> {
    const { payload } = command;
    try {
      const data = payload.data ?? {};
      switch (payload.type) {
        case 'NotificationCreatedEvent':
        case 'notification-created': {
          const recipientId = data.recipientId;
          if (recipientId) {
            const activeTokens = await this.deviceTokenRepository.findActiveByUserId(recipientId);
            if (activeTokens.length > 0) {
              await this.pushPort.sendPushNotification(
                activeTokens.map((t) => t.token),
                {
                  title: data.title ?? 'New Notification',
                  body: data.body ?? '',
                  data: data.data,
                },
              );
            }
          }
          break;
        }

        case 'AuthVerificationCreatedEvent': {
          if (data.email) {
            await this.emailPort.sendEmail({
              to: data.email,
              subject: 'Verify your Eduvia account',
              template: 'auth-verification',
              context: {
                token: data.token,
                code: data.code,
                expiresAt: data.expiresAt,
              },
            });
          }
          break;
        }

        case 'TeacherApplicationReceivedEvent': {
          if (data.email) {
            await this.emailPort.sendEmail({
              to: data.email,
              subject: 'Eduvia - Teacher Application Received',
              template: 'teacher-application-received',
              context: {
                applicantName: data.applicantName,
                applicationId: data.applicationId,
              },
            });
          }
          break;
        }

        case 'TeacherApplicationOutcomeNotificationRequestedEvent': {
          if (data.email) {
            await this.emailPort.sendEmail({
              to: data.email,
              subject: `Eduvia - Application Update: ${data.outcome || 'Decision'}`,
              template: 'teacher-application-outcome',
              context: {
                outcome: data.outcome,
                reason: data.reason,
              },
            });
          }
          break;
        }

        case 'LessonReportSubmittedEvent': {
          this.logger.log(`Dispatching lesson report notification for lesson: ${data.lessonId}`);
          break;
        }

        case 'ReportAiDraftReadyEvent': {
          this.logger.log(`Dispatching AI draft ready notification for lesson: ${data.lessonId}`);
          break;
        }

        case 'LessonScheduledEvent': {
          this.logger.log(`Dispatching lesson scheduled notification: ${data.lessonId}`);
          break;
        }

        case 'LessonCancelledEvent': {
          this.logger.log(`Dispatching lesson cancelled notification: ${data.lessonId}`);
          break;
        }

        case 'SubscriptionPaymentFailedEvent': {
          if (data.email) {
            await this.emailPort.sendEmail({
              to: data.email,
              subject: 'Eduvia - Payment Failed for Subscription',
              template: 'subscription-payment-failed',
              context: {
                subscriptionId: data.subscriptionId,
                amount: data.amount,
                currency: data.currency,
              },
            });
          }
          break;
        }

        default:
          this.logger.debug(`Unhandled dispatch notification event type: ${payload.type}`);
      }
    } catch (error) {
      this.logger.error(
        `Failed to dispatch notification for event ${payload.type}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
