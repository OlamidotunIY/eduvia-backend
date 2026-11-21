import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { AnnouncementCreatedEvent } from '../events';

@Processor('platform-admin-events')
export class AnnouncementEventProcessor extends WorkerHost {
  private readonly logger = new Logger(AnnouncementEventProcessor.name);

  async process(job: Job<any, any, string>): Promise<void> {
    if (job.name === AnnouncementCreatedEvent.eventName) {
      const payload = job.data?.payload ?? job.data;
      this.logger.log(
        `Processing AnnouncementCreatedEvent for announcement: ${payload?.announcementId} (title: ${payload?.title})`,
      );
      return;
    }
  }
}
