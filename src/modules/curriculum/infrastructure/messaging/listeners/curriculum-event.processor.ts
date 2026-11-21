import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { CascadeDeactivateCurriculumNodeCommand } from '../../../application/commands';
import { CurriculumNodeDeactivatedEvent } from '../events';

@Processor('curriculum-events')
@Injectable()
export class CurriculumEventProcessor extends WorkerHost {
  private readonly logger = new Logger(CurriculumEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.debug(`Processing curriculum domain event: ${job.name} (id: ${job.id})`);
    if (job.name === CurriculumNodeDeactivatedEvent.eventName) {
      const payload = job.data?.payload ?? job.data;
      const nodeId = payload?.nodeId;
      if (!nodeId) return;

      await this.commandBus.execute(
        new CascadeDeactivateCurriculumNodeCommand({
          nodeId,
          correlationId: job.data?.correlationId ?? job.id,
        }),
      );
    }
  }
}
