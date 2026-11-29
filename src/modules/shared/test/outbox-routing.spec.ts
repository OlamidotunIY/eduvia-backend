import { OUTBOX_EVENT_ROUTES } from '../infrastructure/outbox/outbox-event-routes';
import { OutboxPublisherService } from '../infrastructure/outbox/outbox-publisher.service';

describe('Outbox Event Routing', () => {
  it('resolves every configured OUTBOX_EVENT_ROUTES queue without null entries', () => {
    const mockPrisma: any = {};
    const makeQueue = (name: string): any => ({ name, add: jest.fn() });

    const publisher = new OutboxPublisherService(
      mockPrisma,
      makeQueue('auth-events'),
      makeQueue('user-events'),
      makeQueue('org-events'),
      makeQueue('classroom-events'),
      makeQueue('board-events'),
      makeQueue('assessment-events'),
      makeQueue('search-events'),
      makeQueue('progress-events'),
      makeQueue('ai-events'),
      makeQueue('notification-events'),
      makeQueue('billing-events'),
      makeQueue('platform-admin-events'),
      makeQueue('curriculum-events'),
      makeQueue('messaging-events'),
    );

    const resolveQueues = (publisher as any).resolveQueues.bind(publisher);

    for (const [eventName, expectedQueues] of Object.entries(
      OUTBOX_EVENT_ROUTES,
    )) {
      const resolved = resolveQueues(eventName);
      expect(resolved.map((r: any) => r.queueName)).toEqual(expectedQueues);
      for (const entry of resolved) {
        expect(entry.queue).toBeDefined();
        expect(entry.queue.name).toBe(entry.queueName);
      }
    }
  });

  it('publishes multi-queue outbox messages with BullMQ-safe jobIds containing no colons', async () => {
    const classroomQueue: any = { name: 'classroom-events', add: jest.fn().mockResolvedValue(undefined) };
    const messagingQueue: any = { name: 'messaging-events', add: jest.fn().mockResolvedValue(undefined) };
    const makeQueue = (name: string): any => ({ name, add: jest.fn() });

    const mockPrisma: any = {
      outboxMessage: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: '01a21cf0-6b1e-7153-8c16-d5a336be8087',
            eventId: 'evt-1',
            type: 'ClassroomCreatedEvent',
            aggregateId: 'class-1',
            aggregateType: 'Classroom',
            correlationId: 'corr-1',
            occurredAt: new Date(),
            payload: { classroomId: 'class-1' },
            attempts: 0,
          },
        ]),
        update: jest.fn().mockResolvedValue(undefined),
      },
    };

    const publisher = new OutboxPublisherService(
      mockPrisma,
      makeQueue('auth-events'),
      makeQueue('user-events'),
      makeQueue('org-events'),
      classroomQueue,
      makeQueue('board-events'),
      makeQueue('assessment-events'),
      makeQueue('search-events'),
      makeQueue('progress-events'),
      makeQueue('ai-events'),
      makeQueue('notification-events'),
      makeQueue('billing-events'),
      makeQueue('platform-admin-events'),
      makeQueue('curriculum-events'),
      messagingQueue,
    );

    await publisher.publishOutboxMessages();

    expect(classroomQueue.add).toHaveBeenCalledTimes(1);
    expect(messagingQueue.add).toHaveBeenCalledTimes(1);
    const classroomJobId = classroomQueue.add.mock.calls[0][2].jobId;
    const messagingJobId = messagingQueue.add.mock.calls[0][2].jobId;
    expect(classroomJobId).not.toContain(':');
    expect(messagingJobId).not.toContain(':');
    expect(classroomJobId).not.toEqual(messagingJobId);
  });
});
