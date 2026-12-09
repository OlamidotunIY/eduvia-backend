import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { OutboxStatus } from '@generated/prisma/enums';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma.service';
import { OUTBOX_EVENT_ROUTES } from './outbox-event-routes';
import { OutboxWakeup } from './outbox-wakeup';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
class OutboxPublisherService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisherService.name);
  private readonly batchSize = Number(process.env.OUTBOX_PUBLISH_BATCH_SIZE ?? 50);
  private isPublishing = false;
  private pendingRescan = false;
  private unsubscribeWakeup?: () => void;

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('auth-events') private readonly authEventsQueue: Queue,
    @InjectQueue('user-events') private readonly userEventsQueue: Queue,
    @InjectQueue('org-events') private readonly orgEventQueue: Queue,
    @InjectQueue('classroom-events') private readonly classroomEventQueue: Queue,
    @InjectQueue('board-events') private readonly boardEventsQueue: Queue,
    @InjectQueue('assessment-events') private readonly assessmentEventsQueue: Queue,
    @InjectQueue('search-events') private readonly searchEventsQueue: Queue,
    @InjectQueue('progress-events') private readonly progressEventsQueue: Queue,
    @InjectQueue('ai-events') private readonly aiEventsQueue: Queue,
    @InjectQueue('notification-events') private readonly notificationEventsQueue: Queue,
    @InjectQueue('billing-events') private readonly billingEventsQueue: Queue,
    @InjectQueue('platform-admin-events') private readonly platformAdminEventsQueue: Queue,
    @InjectQueue('curriculum-events') private readonly curriculumEventsQueue: Queue,
    @Optional()
    @InjectQueue('messaging-events')
    private readonly messagingEventsQueue?: Queue,
  ) {}

  onModuleInit(): void {
    this.unsubscribeWakeup = OutboxWakeup.subscribe(() => {
      void this.publishPending();
    });
  }

  onModuleDestroy(): void {
    this.unsubscribeWakeup?.();
  }

  @Cron(CronExpression.EVERY_5_SECONDS)
  async publishOutboxMessages(): Promise<void> {
    await this.publishPending();
  }

  public triggerImmediatePublish(): void {
    void this.publishPending();
  }

  private async publishPending(): Promise<void> {
    if (this.isPublishing) {
      this.pendingRescan = true;
      return;
    }

    this.isPublishing = true;

    try {
      const messages = await this.prisma.outboxMessage.findMany({
        where: { status: OutboxStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        take: this.batchSize,
      });

      if (messages.length === 0) {
        return;
      }

      for (const message of messages) {
        const queues = this.resolveQueues(message.type);

        if (queues.length === 0) {
          const structuredError = JSON.stringify({
            code: 'UNROUTABLE_EVENT',
            message: `No BullMQ route configured for ${message.type}`,
            occurredAt: new Date().toISOString(),
          });
          this.logger.error(
            `Dead-lettering unroutable outbox message ${message.id} (${message.type}): No BullMQ route configured`,
          );
          await this.prisma.outboxMessage.update({
            where: { id: message.id },
            data: {
              status: OutboxStatus.FAILED,
              lastError: structuredError,
            },
          });
          continue;
        }

        try {
          for (const { queueName, queue } of queues) {
            await queue.add(
              message.type,
              {
                eventId: message.eventId,
                aggregateId: message.aggregateId,
                aggregateType: message.aggregateType,
                correlationId: message.correlationId,
                occurredAt: message.occurredAt,
                payload: message.payload,
              },
              {
                jobId: (
                  queues.length > 1
                    ? `${message.id}__${queueName}`
                    : message.id
                ).replace(/:/g, '_'),
              },
            );
          }

          await this.prisma.outboxMessage.update({
            where: { id: message.id },
            data: {
              status: OutboxStatus.PROCESSED,
              processedAt: new Date(),
              lastError: null,
            },
          });
        } catch (queueError) {
          const nextAttempts = message.attempts + 1;
          const maxAttempts = 5;
          const isExhausted = nextAttempts >= maxAttempts;

          const errorPayload = JSON.stringify({
            code: 'QUEUE_PUBLISH_ERROR',
            message: (queueError as Error)?.message ?? 'Unknown queue publish error',
            attempt: nextAttempts,
            occurredAt: new Date().toISOString(),
          });

          await this.prisma.outboxMessage.update({
            where: { id: message.id },
            data: {
              attempts: nextAttempts,
              status: isExhausted ? OutboxStatus.FAILED : OutboxStatus.PENDING,
              lastError: errorPayload,
            },
          });

          if (isExhausted) {
            this.logger.error(
              `Outbox message ${message.id} (${message.type}) failed permanently after ${nextAttempts} attempts`,
              queueError,
            );
          } else {
            this.logger.warn(
              `Outbox message ${message.id} (${message.type}) transient error (attempt ${nextAttempts}/${maxAttempts}): ${(queueError as Error)?.message}`,
            );
          }
        }
      }
    } catch (error) {
      this.logger.error('Failed to publish pending outbox messages', error);
    } finally {
      this.isPublishing = false;
      if (this.pendingRescan) {
        this.pendingRescan = false;
        void this.publishPending();
      }
    }
  }

  private resolveQueues(
    eventType: string,
  ): Array<{ queueName: string; queue: Queue }> {
    const route = OUTBOX_EVENT_ROUTES.get(eventType);
    if (!route) {
      return [];
    }

    const queueNames = Array.isArray(route) ? route : [route];
    const resolved: Array<{ queueName: string; queue: Queue }> = [];
    for (const queueName of queueNames) {
      const queue = this.resolveQueueByName(queueName);
      if (queue) {
        resolved.push({ queueName, queue });
      }
    }
    return resolved;
  }

  private resolveQueueByName(queueName: string): Queue | null {
    if (queueName === 'auth-events') {
      return this.authEventsQueue;
    }

    if (queueName === 'user-events') {
      return this.userEventsQueue;
    }

    if (queueName === 'org-events') {
      return this.orgEventQueue;
    }

    if (queueName === 'classroom-events') {
      return this.classroomEventQueue;
    }

    if (queueName === 'board-events') {
      return this.boardEventsQueue;
    }

    if (queueName === 'assessment-events') {
      return this.assessmentEventsQueue;
    }

    if (queueName === 'search-events') {
      return this.searchEventsQueue;
    }

    if (queueName === 'progress-events') {
      return this.progressEventsQueue;
    }

    if (queueName === 'ai-events') {
      return this.aiEventsQueue;
    }

    if (queueName === 'notification-events') {
      return this.notificationEventsQueue;
    }

    if (queueName === 'billing-events') {
      return this.billingEventsQueue;
    }

    if (queueName === 'platform-admin-events') {
      return this.platformAdminEventsQueue;
    }

    if (queueName === 'curriculum-events') {
      return this.curriculumEventsQueue;
    }

    if (queueName === 'messaging-events') {
      return this.messagingEventsQueue ?? null;
    }

    return null;
  }
}

export { OutboxPublisherService };
