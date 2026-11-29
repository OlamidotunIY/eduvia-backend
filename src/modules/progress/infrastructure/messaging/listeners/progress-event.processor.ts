import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  AIJobCompletedEvent,
  LessonCompletedEvent,
  MasteryUpdatedEvent,
} from '../events';
import { SyncProgressEventCommand } from '../../../application/commands';

@Processor('progress-events')
@Injectable()
export class ProgressEventProcessor extends WorkerHost {
  private readonly logger = new Logger(ProgressEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name, data } = job;
    this.logger.debug(`Processing progress domain event: ${name} (id: ${job.id})`);
    const payload = data?.payload || data || {};
    const correlationId = data?.correlationId ?? job.id;

    if (name === LessonCompletedEvent.eventName || name === 'LessonMarkingEvent') {
      await this.commandBus.execute(
        new SyncProgressEventCommand({
          type: 'lesson-completed',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    if (name === MasteryUpdatedEvent.eventName) {
      await this.commandBus.execute(
        new SyncProgressEventCommand({
          type: 'mastery-updated',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    if (name === AIJobCompletedEvent.eventName) {
      await this.commandBus.execute(
        new SyncProgressEventCommand({
          type: 'ai-job-completed',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    if (name === 'ClassroomDeletedEvent') {
      await this.commandBus.execute(
        new SyncProgressEventCommand({
          type: 'classroom-deleted',
          data: payload,
          correlationId,
        }),
      );
      return;
    }

    this.logger.debug(`Unhandled event '${name}' in ProgressEventProcessor`);
  }
}
