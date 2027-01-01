import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService } from '@modules/shared';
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
import {
  CreateNotificationCommand,
  DispatchNotificationCommand,
} from '../../../application/commands';
import { GetUnreadNotificationCountQuery } from '../../../application/queries';
import { NotificationChannel, NotificationType } from '../../../domain';
import { NotificationsGateway } from '../../../presentation/gateways/notifications.gateway';

@Processor('notification-events')
@Injectable()
export class NotificationEventProcessor extends WorkerHost {
  private readonly logger = new Logger(NotificationEventProcessor.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly notificationsGateway: NotificationsGateway,
    @Optional() private readonly prisma?: PrismaService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name } = job;
    this.logger.log(`Processing notification domain event: ${name} (id: ${job.id})`);
    const payload = job.data?.payload ?? job.data ?? {};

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

    // Persist real in-app/push notification records for domain events.
    if (name !== NotificationCreatedEvent.eventName) {
      await this.persistNotificationsForEvent(name, payload);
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
          `Processed event '${name}' in NotificationEventProcessor`,
        );
    }
  }

  private async persistNotificationsForEvent(
    eventName: string,
    payload: Record<string, any>,
  ): Promise<void> {
    if (!this.prisma) return;
    try {
      switch (eventName) {
        case OrganizationInvitationSentEvent.eventName: {
          const email = String(payload.inviteeEmail ?? payload.email ?? '')
            .trim()
            .toLowerCase();
          if (!email) return;
          const invitee = await this.prisma.user.findFirst({
            where: { email },
            select: { id: true },
          });
          if (!invitee) return;
          const orgName = String(payload.orgName ?? 'an organization');
          const inviterName = String(payload.inviterName ?? 'A team member');
          const role = String(payload.role ?? 'Member');
          await this.saveNotification(
            invitee.id,
            NotificationType.org_invitation_sent,
            'Organization invitation',
            `${inviterName} invited you to join ${orgName} as ${role}.`,
            {
              orgId: this.extractId(payload.orgId),
              orgName,
              invitationId: this.extractId(payload.invitationId),
              role,
            },
          );
          return;
        }

        case 'OrganizationInvitationAcceptedEvent': {
          const orgId = this.extractId(payload.orgId);
          const acceptedByUserId = this.extractId(payload.acceptedByUserId);
          const invitationId = this.extractId(payload.invitationId);
          if (!orgId) return;

          const [org, acceptedUser, invitation, admins] = await Promise.all([
            this.prisma.organization.findUnique({
              where: { id: orgId },
              select: { name: true, ownerId: true },
            }),
            acceptedByUserId
              ? this.prisma.user.findUnique({
                  where: { id: acceptedByUserId },
                  select: { firstName: true, lastName: true, email: true },
                })
              : null,
            invitationId
              ? this.prisma.organizationInvitation.findUnique({
                  where: { id: invitationId },
                  select: { inviterUserId: true },
                })
              : null,
            this.getOrgAdminUserIds(orgId),
          ]);

          const recipients = new Set<string>(admins);
          if (org?.ownerId) recipients.add(org.ownerId);
          if (invitation?.inviterUserId) recipients.add(invitation.inviterUserId);
          if (acceptedByUserId) recipients.delete(acceptedByUserId);

          const memberName = this.formatUserName(acceptedUser, 'A new member');
          const orgName = org?.name ?? 'your organization';
          await Promise.all(
            Array.from(recipients).map((recipientId) =>
              this.saveNotification(
                recipientId,
                NotificationType.org_approved,
                'Invitation accepted',
                `${memberName} accepted the invitation to join ${orgName}.`,
                {
                  orgId,
                  orgName,
                  invitationId,
                  memberUserId: acceptedByUserId,
                  role: payload.role,
                },
              ),
            ),
          );
          return;
        }

        case TeacherApplicationReceivedEvent.eventName: {
          const orgId = this.extractId(payload.orgId);
          const applicantUserId = this.extractId(payload.applicantUserId);
          if (!orgId) return;
          const [org, admins, applicant] = await Promise.all([
            this.prisma.organization.findUnique({
              where: { id: orgId },
              select: { name: true, ownerId: true },
            }),
            this.getOrgAdminUserIds(orgId),
            applicantUserId
              ? this.prisma.user.findUnique({
                  where: { id: applicantUserId },
                  select: { firstName: true, lastName: true, email: true },
                })
              : null,
          ]);
          const recipients = new Set<string>(admins);
          if (org?.ownerId) recipients.add(org.ownerId);
          const applicantName = this.formatUserName(
            applicant,
            String(payload.applicantName ?? 'A teacher'),
          );
          const orgName = org?.name ?? 'your organization';
          await Promise.all(
            Array.from(recipients).map((recipientId) =>
              this.saveNotification(
                recipientId,
                NotificationType.teacher_application_received,
                'New teacher application',
                `${applicantName} applied to join ${orgName}.`,
                {
                  orgId,
                  orgName,
                  applicationId: this.extractId(payload.applicationId),
                  applicantUserId,
                },
              ),
            ),
          );
          return;
        }

        case TeacherApplicationOutcomeNotificationRequestedEvent.eventName: {
          const recipientId = this.extractId(payload.applicantUserId);
          if (!recipientId) return;
          const outcome = String(payload.outcome ?? 'updated');
          await this.saveNotification(
            recipientId,
            NotificationType.teacher_application_result,
            `Application ${outcome}`,
            `Your teacher application has been ${outcome}.${payload.reason ? ` Reason: ${payload.reason}` : ''}`,
            {
              orgId: this.extractId(payload.orgId),
              applicationId: this.extractId(payload.applicationId),
              outcome,
            },
          );
          return;
        }

        case 'MessageSentEvent': {
          const conversationId = this.extractId(payload.conversationId);
          const senderId = this.extractId(payload.senderId);
          if (!conversationId || !senderId) return;

          const [conversation, sender] = await Promise.all([
            this.prisma.conversation.findUnique({
              where: { id: conversationId },
              select: {
                id: true,
                orgId: true,
                type: true,
                subject: true,
                participants: true,
              },
            }),
            this.prisma.user.findUnique({
              where: { id: senderId },
              select: { firstName: true, lastName: true, email: true },
            }),
          ]);
          if (!conversation) return;

          const participantIds = this.extractParticipantIds(
            conversation.participants,
          );
          participantIds.delete(senderId);
          if (participantIds.size === 0) return;

          const senderName = this.formatUserName(sender, 'Someone');
          const rawContent = String(payload.content ?? '').trim();
          const preview = rawContent
            ? rawContent.length > 120
              ? `${rawContent.slice(0, 117)}...`
              : rawContent
            : 'Sent an attachment';
          const isGroup =
            conversation.type === 'classroom_group' ||
            conversation.type === 'parent_group';
          const title = isGroup && conversation.subject
            ? `${senderName} in ${conversation.subject}`
            : `New message from ${senderName}`;

          await Promise.all(
            Array.from(participantIds).map((recipientId) =>
              this.saveNotification(
                recipientId,
                NotificationType.new_message,
                title,
                preview,
                {
                  orgId: conversation.orgId,
                  conversationId: conversation.id,
                  messageId: payload.messageId,
                  senderId,
                },
              ),
            ),
          );
          return;
        }

        case LessonScheduledEvent.eventName:
        case LessonCancelledEvent.eventName:
        case 'LessonStartedEvent':
        case 'LessonRescheduledEvent': {
          const lessonId = this.extractId(payload.lessonId);
          if (!lessonId) return;
          const lesson = await this.prisma.lesson.findUnique({
            where: { id: lessonId },
            select: {
              id: true,
              orgId: true,
              teacherId: true,
              coverTeacherId: true,
              scheduledAt: true,
              cancelledBy: true,
              cancelledReason: true,
              classroom: {
                select: {
                  name: true,
                  enrollments: {
                    where: { status: 'active' },
                    select: { studentId: true },
                  },
                },
              },
            },
          });
          if (!lesson) return;

          const recipients = new Set<string>();
          if (lesson.teacherId) recipients.add(lesson.teacherId);
          if (lesson.coverTeacherId) recipients.add(lesson.coverTeacherId);
          for (const e of lesson.classroom?.enrollments ?? []) {
            if (e.studentId) recipients.add(e.studentId);
          }

          if (eventName === LessonCancelledEvent.eventName && lesson.cancelledBy) {
            recipients.delete(lesson.cancelledBy);
          }

          const className = lesson.classroom?.name ?? 'your classroom';
          const when = lesson.scheduledAt
            ? new Date(lesson.scheduledAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })
            : '';

          let type = NotificationType.lesson_scheduled;
          let title = 'Lesson scheduled';
          let body = `A lesson for ${className}${when ? ` is scheduled for ${when}` : ' has been scheduled'}.`;

          if (eventName === LessonCancelledEvent.eventName) {
            type = NotificationType.lesson_cancelled;
            title = 'Lesson cancelled';
            body = `Your lesson for ${className}${when ? ` (${when})` : ''} was cancelled.${lesson.cancelledReason ? ` Reason: ${lesson.cancelledReason}` : ''}`;
          } else if (eventName === 'LessonStartedEvent') {
            type = NotificationType.lesson_started;
            title = 'Lesson is live';
            body = `${className} has started. Tap to join the live session.`;
          } else if (eventName === 'LessonRescheduledEvent') {
            type = NotificationType.lesson_rescheduled;
            title = 'Lesson rescheduled';
            body = `Your lesson for ${className} was rescheduled${when ? ` to ${when}` : ''}.`;
          }

          await Promise.all(
            Array.from(recipients).map((recipientId) =>
              this.saveNotification(recipientId, type, title, body, {
                orgId: lesson.orgId,
                lessonId: lesson.id,
                subject: className,
              }),
            ),
          );
          return;
        }

        case LessonReportSubmittedEvent.eventName:
        case ReportAiDraftReadyEvent.eventName: {
          const lessonId = this.extractId(payload.lessonId);
          if (!lessonId) return;
          const lesson = await this.prisma.lesson.findUnique({
            where: { id: lessonId },
            select: {
              id: true,
              orgId: true,
              teacherId: true,
              classroom: {
                select: {
                  name: true,
                  enrollments: {
                    where: { status: 'active' },
                    select: { studentId: true },
                  },
                },
              },
            },
          });
          if (!lesson) return;
          const className = lesson.classroom?.name ?? 'your lesson';

          if (eventName === ReportAiDraftReadyEvent.eventName) {
            if (!lesson.teacherId) return;
            await this.saveNotification(
              lesson.teacherId,
              NotificationType.report_ai_draft_ready,
              'Lesson report draft ready',
              `An AI report draft is ready for review for ${className}.`,
              { orgId: lesson.orgId, lessonId: lesson.id, subject: className },
            );
            return;
          }

          const recipients = (lesson.classroom?.enrollments ?? [])
            .map((e) => e.studentId)
            .filter(Boolean);
          await Promise.all(
            recipients.map((recipientId) =>
              this.saveNotification(
                recipientId,
                NotificationType.report_submitted,
                'New lesson report',
                `A lesson report has been submitted for ${className}.`,
                { orgId: lesson.orgId, lessonId: lesson.id, subject: className },
              ),
            ),
          );
          return;
        }

        case SubscriptionPaymentFailedEvent.eventName:
        case 'SubscriptionRenewedEvent': {
          const orgId = this.extractId(payload.orgId);
          if (!orgId) return;
          const admins = await this.getOrgAdminUserIds(orgId);
          const isFailed = eventName === SubscriptionPaymentFailedEvent.eventName;
          await Promise.all(
            admins.map((recipientId) =>
              this.saveNotification(
                recipientId,
                isFailed
                  ? NotificationType.subscription_payment_failed
                  : NotificationType.subscription_renewed,
                isFailed ? 'Subscription payment failed' : 'Subscription renewed',
                isFailed
                  ? 'A subscription payment could not be processed. Please update your billing method.'
                  : 'Your organization subscription has been renewed successfully.',
                {
                  orgId,
                  subscriptionId: payload.subscriptionId,
                  amount: payload.amount,
                  currency: payload.currency,
                },
              ),
            ),
          );
          return;
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to persist notifications for event ${eventName}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }

  private async saveNotification(
    recipientId: string,
    type: NotificationType,
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<void> {
    if (!recipientId) return;
    await this.commandBus.execute(
      new CreateNotificationCommand(
        recipientId,
        type,
        title,
        body,
        data,
        NotificationChannel.all,
      ),
    );
  }

  private async getOrgAdminUserIds(orgId: string): Promise<string[]> {
    if (!this.prisma) return [];
    const memberships = await this.prisma.organizationMembership.findMany({
      where: {
        orgId,
        status: 'active',
        role: { in: ['OrgOwner', 'OrgAdmin'] },
      },
      select: { userId: true },
    });
    return memberships.map((m) => m.userId);
  }

  private extractParticipantIds(raw: unknown): Set<string> {
    const ids = new Set<string>();
    if (!Array.isArray(raw)) return ids;
    for (const item of raw) {
      if (typeof item === 'string' && item.trim()) {
        ids.add(item.trim());
      } else if (item && typeof item === 'object') {
        const obj = item as Record<string, unknown>;
        const id = obj.userId ?? obj.id;
        if (typeof id === 'string' && id.trim()) {
          ids.add(id.trim());
        }
      }
    }
    return ids;
  }

  private extractId(raw: unknown): string | undefined {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      return trimmed || undefined;
    }
    if (raw && typeof raw === 'object') {
      const obj = raw as Record<string, unknown>;
      const val = obj.value ?? obj._value ?? obj.id;
      if (typeof val === 'string' && val.trim()) {
        return val.trim();
      }
    }
    return undefined;
  }

  private formatUserName(
    user: { firstName?: string | null; lastName?: string | null; email?: string | null } | null,
    fallback: string,
  ): string {
    if (!user) return fallback;
    const full = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
    return full || user.email || fallback;
  }
}
