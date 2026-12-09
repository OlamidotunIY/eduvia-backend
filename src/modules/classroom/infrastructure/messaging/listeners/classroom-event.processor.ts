import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Optional } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { LessonGateway } from '../../../presentation/gateways/lesson.gateway';
import {
  ClassroomCreatedEvent,
  ClassroomRecurrenceUpdatedEvent,
  LessonCancelledEvent,
  LessonReportSubmittedEvent,
  LessonStartedEvent,
  MeetingCreatedEvent,
} from '../events';
import {
  SyncLessonEventCommand,
  SyncLessonEventResult,
} from '../../../application/commands';

@Processor('classroom-events')
@Injectable()
export class ClassroomEventProcessor extends WorkerHost {
  constructor(
    private readonly commandBus: CommandBus,
    @Optional() private readonly lessonGateway?: LessonGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    const { name, data } = job;
    const correlationId = data?.correlationId;

    switch (name) {
      case ClassroomCreatedEvent.eventName: {
        const payload = data.payload as ClassroomCreatedEvent['payload'];
        await this.commandBus.execute(
          new SyncLessonEventCommand({
            action: 'classroom_created',
            classroomId: payload.classroomId,
            correlationId,
          }),
        );
        return;
      }

      case ClassroomRecurrenceUpdatedEvent.eventName: {
        const payload = data.payload as ClassroomRecurrenceUpdatedEvent['payload'];
        await this.commandBus.execute(
          new SyncLessonEventCommand({
            action: 'classroom_recurrence_updated',
            classroomId: payload.classroomId,
            correlationId,
          }),
        );
        return;
      }

      case LessonReportSubmittedEvent.eventName: {
        const payload = data.payload as LessonReportSubmittedEvent['payload'];
        await this.commandBus.execute(
          new SyncLessonEventCommand({
            action: 'lesson_report_submitted',
            lessonId: payload.lessonId,
            correlationId,
          }),
        );
        return;
      }

      case MeetingCreatedEvent.eventName: {
        const payload = data.payload as MeetingCreatedEvent['payload'];
        const result = await this.commandBus.execute<
          SyncLessonEventCommand,
          SyncLessonEventResult
        >(
          new SyncLessonEventCommand({
            action: 'meeting_created',
            lessonId: payload.lessonId,
            meetingId: payload.meetingId,
            videoProvider: payload.videoProvider,
            meetLink: payload.meetLink,
            correlationId,
          }),
        );
        if (result?.meetLink) {
          this.lessonGateway?.broadcastMeetLink(payload.lessonId, result.meetLink);
        }
        return;
      }

      case LessonStartedEvent.eventName: {
        const payload = data.payload as LessonStartedEvent['payload'];
        const result = await this.commandBus.execute<
          SyncLessonEventCommand,
          SyncLessonEventResult
        >(
          new SyncLessonEventCommand({
            action: 'lesson_started',
            lessonId: payload.lessonId,
            correlationId,
          }),
        );
        if (result?.meetLink) {
          this.lessonGateway?.broadcastMeetLink(payload.lessonId, result.meetLink);
        }
        if (result?.statusChangedTo) {
          this.lessonGateway?.broadcastStatusChange(
            payload.lessonId,
            result.statusChangedTo,
          );
        }
        return;
      }

      case LessonCancelledEvent.eventName: {
        const payload = data.payload as LessonCancelledEvent['payload'];
        const result = await this.commandBus.execute<
          SyncLessonEventCommand,
          SyncLessonEventResult
        >(
          new SyncLessonEventCommand({
            action: 'lesson_cancelled',
            lessonId: payload.lessonId,
            correlationId,
          }),
        );
        if (result?.statusChangedTo) {
          this.lessonGateway?.broadcastStatusChange(
            payload.lessonId,
            result.statusChangedTo,
          );
        }
        return;
      }

      case 'ClassroomDeletedEvent': {
        return;
      }
    }
  }
}
