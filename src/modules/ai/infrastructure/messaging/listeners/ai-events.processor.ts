import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { CommandBus } from '@nestjs/cqrs';
import { SyncAiEventCommand } from '../../../application/commands';

@Processor('ai-events', {
  concurrency: 2,
  limiter: { max: 10, duration: 60_000 },
})
export class AiEventProcessor extends WorkerHost {
  private readonly logger = new Logger(AiEventProcessor.name);

  constructor(private readonly commandBus: CommandBus) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.debug(`Processing ai domain event: ${job.name} (id: ${job.id})`);
    const payload = job.data?.payload ?? job.data ?? {};
    const correlationId = job.data?.correlationId ?? job.id;

    await this.commandBus.execute(
      new SyncAiEventCommand({
        type: job.name,
        data: payload,
        correlationId,
      }),
    );
  }
}
