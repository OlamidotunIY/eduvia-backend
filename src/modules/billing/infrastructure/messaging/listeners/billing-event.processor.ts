import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  OrgBillingAccountCreatedEvent,
  SubscriptionPlanCreatedEvent,
} from '../events';
import { SyncBillingEventCommand } from '../../../application/commands';

@Processor('billing-events')
@Injectable()
export class BillingEventProcessor extends WorkerHost {
  private readonly logger = new Logger(BillingEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name } = job;
    this.logger.log(`Processing billing domain event: ${name}`);

    const payload = (job.data?.payload ?? job.data ?? {}) as Record<string, unknown>;
    const correlationId = (job.data?.correlationId as string | undefined) ?? job.id;

    switch (name) {
      case SubscriptionPlanCreatedEvent.eventName:
        await this.commandBus.execute(
          new SyncBillingEventCommand({
            type: 'plan-created',
            data: payload,
            correlationId,
          }),
        );
        return;

      case OrgBillingAccountCreatedEvent.eventName:
        await this.commandBus.execute(
          new SyncBillingEventCommand({
            type: 'account-created',
            data: payload,
            correlationId,
          }),
        );
        return;

      case 'OrganizationCreatedEvent':
        await this.commandBus.execute(
          new SyncBillingEventCommand({
            type: 'org-created',
            data: payload,
            correlationId,
          }),
        );
        return;

      case 'ParentProfileCreatedEvent':
        await this.commandBus.execute(
          new SyncBillingEventCommand({
            type: 'parent-created',
            data: payload,
            correlationId,
          }),
        );
        return;

      default:
        this.logger.debug(`Unhandled billing event: ${name}`);
        return;
    }
  }
}
