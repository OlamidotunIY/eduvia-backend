import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import {
  IClassroomRepository,
  ILessonRepository,
  VideoProvider,
} from '../../../domain';
import { ClassroomLessonMaterializer } from '../../services/classroom-lesson-materializer.service';
import { VideoProviderFactory } from '../../../infrastructure/video';
import { SyncLessonEventCommand } from './sync-lesson-event.command';

export interface SyncLessonEventResult {
  meetLink?: string;
  statusChangedTo?: 'LIVE' | 'CANCELLED';
}

@CommandHandler(SyncLessonEventCommand)
export class SyncLessonEventHandler
  implements ICommandHandler<SyncLessonEventCommand, SyncLessonEventResult>
{
  private readonly logger = new Logger(SyncLessonEventHandler.name);

  constructor(
    private readonly classroomRepository: IClassroomRepository,
    private readonly lessonRepository: ILessonRepository,
    private readonly materializer: ClassroomLessonMaterializer,
    private readonly videoFactory: VideoProviderFactory,
  ) {}

  async execute(
    command: SyncLessonEventCommand,
  ): Promise<SyncLessonEventResult> {
    const { payload } = command;
    const { action, classroomId, lessonId, correlationId } = payload;

    switch (action) {
      case 'classroom_created': {
        if (!classroomId) return {};
        const classroom = await this.classroomRepository.findById(classroomId);
        if (classroom) {
          await this.materializer.materializeClassroom(classroom, {
            horizonWeeks: 8,
          });
        }
        return {};
      }

      case 'classroom_recurrence_updated': {
        if (!classroomId) return {};
        const classroom = await this.classroomRepository.findById(classroomId);
        if (classroom) {
          await this.materializer.reconcileClassroomRecurrence(classroom, {
            horizonWeeks: 8,
          });
        }
        return {};
      }

      case 'lesson_report_submitted': {
        if (!lessonId) return {};
        const lesson = await this.lessonRepository.findById(lessonId);
        if (lesson) {
          lesson.markReported(correlationId);
          await this.lessonRepository.save(lesson);
        }
        return {};
      }

      case 'meeting_created': {
        if (!lessonId) return {};
        const lesson = await this.lessonRepository.findById(lessonId);
        if (lesson && payload.meetingId && payload.meetLink) {
          lesson.attachMeeting(
            payload.meetingId,
            (payload.videoProvider as VideoProvider) ?? VideoProvider.GOOGLE_MEET,
            payload.meetLink,
          );
          await this.lessonRepository.save(lesson);
          return { meetLink: payload.meetLink };
        }
        return {};
      }

      case 'lesson_started': {
        if (!lessonId) return {};
        const lesson = await this.lessonRepository.findById(lessonId);
        if (!lesson) return {};

        let meetLink = lesson.meetLink;
        if (!meetLink) {
          const video = this.videoFactory.getDefault();
          const meeting = await video.createMeeting({
            topic: `Classroom Lesson — ${lesson.getId()}`,
            scheduledAt: lesson.scheduledAt,
            durationMins: lesson.durationMins,
            hostEmail: 'teacher@eduvia.internal',
            orgId: lesson.orgId,
            lessonId: lesson.getId(),
          });

          const providerEnum =
            meeting.provider === 'zoom'
              ? VideoProvider.ZOOM
              : VideoProvider.GOOGLE_MEET;

          lesson.attachMeeting(
            meeting.meetingId ?? meeting.meetLink,
            providerEnum,
            meeting.meetLink,
          );
          await this.lessonRepository.save(lesson);
          meetLink = meeting.meetLink;
        }

        return { meetLink: meetLink ?? undefined, statusChangedTo: 'LIVE' };
      }

      case 'lesson_cancelled': {
        if (!lessonId) return {};
        const lesson = await this.lessonRepository.findById(lessonId);
        if (lesson?.meetingId && lesson.videoProvider) {
          try {
            const provider =
              lesson.videoProvider === VideoProvider.ZOOM
                ? 'zoom'
                : 'google_meet';
            const video = this.videoFactory.get(provider);
            await video.deleteMeeting(lesson.meetingId);
          } catch (error) {
            this.logger.warn(
              `Failed to clean up meeting for cancelled lesson ${lessonId}: ${(error as Error).message}`,
            );
          }
        }
        return { statusChangedTo: 'CANCELLED' };
      }
    }
  }
}
