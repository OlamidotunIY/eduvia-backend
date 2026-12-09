import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  OrganizationCreatedEvent,
  OrganizationInvitationAcceptedEvent,
  TeacherApplicationApprovedEvent,
} from '../events';
import { SyncOrgEventCommand } from '../../../application/commands';

@Processor('org-events')
@Injectable()
export class OrganizationEventProcessor extends WorkerHost {
  private readonly logger = new Logger(OrganizationEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.debug(`Processing org domain event: ${job.name} (id: ${job.id})`);
    const payload = job.data?.payload ?? job.data;
    const correlationId = job.data?.correlationId ?? job.id;

    if (job.name === OrganizationCreatedEvent.eventName) {
      await this.commandBus.execute(
        new SyncOrgEventCommand({
          type: 'org-created',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    if (job.name === OrganizationInvitationAcceptedEvent.eventName) {
      await this.commandBus.execute(
        new SyncOrgEventCommand({
          type: 'invitation-accepted',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    if (job.name === TeacherApplicationApprovedEvent.eventName) {
      await this.commandBus.execute(
        new SyncOrgEventCommand({
          type: 'teacher-application-approved',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    this.logger.debug(`Unhandled event '${job.name}' in OrganizationEventProcessor`);
  }
}
