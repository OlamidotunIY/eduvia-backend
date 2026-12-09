import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  AssessmentFinalizedEvent,
  LessonCompletedEvent,
  StudentResponseSubmittedEvent,
} from '../events';
import { SyncAssessmentEventCommand } from '../../../application/commands';

@Processor('assessment-events')
@Injectable()
export class AssessmentEventProcessor extends WorkerHost {
  private readonly logger = new Logger(AssessmentEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.debug(`Processing assessment domain event: ${job.name} (id: ${job.id})`);
    const payload = job.data?.payload ?? job.data;

    switch (job.name) {
      case StudentResponseSubmittedEvent.eventName:
        await this.commandBus.execute(
          new SyncAssessmentEventCommand({
            type: 'submission',
            data: payload,
            correlationId: job.data?.correlationId ?? job.id,
          }),
        );
        return;

      case AssessmentFinalizedEvent.eventName:
        await this.commandBus.execute(
          new SyncAssessmentEventCommand({
            type: 'finalized',
            data: payload,
            correlationId: job.data?.correlationId ?? job.id,
          }),
        );
        return;

      case LessonCompletedEvent.eventName:
        await this.commandBus.execute(
          new SyncAssessmentEventCommand({
            type: 'lesson-completed',
            data: payload,
            correlationId: job.data?.correlationId ?? job.id,
          }),
        );
        return;

      case 'ClassroomDeletedEvent':
        await this.commandBus.execute(
          new SyncAssessmentEventCommand({
            type: 'classroom-deleted',
            data: payload,
            correlationId: job.data?.correlationId ?? job.id,
          }),
        );
        return;

      default:
        this.logger.debug(`Unhandled assessment event: ${job.name}`);
        return;
    }
  }
}
