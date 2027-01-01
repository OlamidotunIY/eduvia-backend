import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, Optional } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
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
    @Optional() private readonly prisma?: PrismaService,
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
            let pushEnabled = true;
            if (this.prisma) {
              const userSettings = await this.prisma.userSettings
                .findUnique({
                  where: { userId: recipientId },
                  select: { notifications: true },
                })
                .catch(() => null);
              const prefs = userSettings?.notifications as
                | Record<string, unknown>
                | null
                | undefined;
              if (prefs && prefs.push === false) {
                pushEnabled = false;
              }
            }
            if (pushEnabled) {
              const activeTokens =
                await this.deviceTokenRepository.findActiveByUserId(recipientId);
              if (activeTokens.length > 0) {
                const pushResult = await this.pushPort.sendPushNotification(
                  activeTokens.map((t) => t.token),
                  {
                    title: data.title ?? 'New Notification',
                    body: data.body ?? '',
                    data: data.data,
                  },
                );
                if (pushResult.invalidTokens.length > 0) {
                  await Promise.all(
                    pushResult.invalidTokens.map((token) =>
                      this.deviceTokenRepository
                        .deactivateToken(token)
                        .catch((err) =>
                          this.logger.warn(
                            `Failed to deactivate invalid token: ${(err as Error).message}`,
                          ),
                        ),
                    ),
                  );
                }
              }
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

        case 'OrganizationInvitationSentEvent': {
          const recipientEmail =
            typeof data.inviteeEmail === 'string'
              ? data.inviteeEmail
              : typeof data.email === 'string'
                ? data.email
                : null;
          if (recipientEmail) {
            const frontendUrl = (
              process.env['FRONTEND_APP_URL'] ||
              process.env['FRONTEND_URL'] ||
              process.env['APP_URL'] ||
              'https://app.eduvia.name.ng'
            ).replace(/\/+$/, '');
            const inviteUrl = data.rawToken
              ? `${frontendUrl}/invite/organization/${encodeURIComponent(String(data.rawToken))}`
              : frontendUrl;
            const orgName = String(data.orgName ?? 'an academy on Eduvia');
            const roleLabel =
              data.role === 'TeachingAssistant'
                ? 'Teaching Assistant'
                : String(data.role ?? 'Member');
            const expiresDate = data.expiresAt
              ? new Date(data.expiresAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })
              : '';

            await this.emailPort.sendEmail({
              to: recipientEmail,
              subject: `You're invited to join ${orgName} on Eduvia`,
              template: 'org-member-invite',
              context: {
                orgName,
                inviterName: data.inviterName,
                role: roleLabel,
                inviteUrl,
                expiresDate,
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
