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
});
