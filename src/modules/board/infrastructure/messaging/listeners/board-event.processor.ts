import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  BoardCreatedEvent,
  QuestionAttachedToBoardEvent,
  QuestionRemovedFromBoardEvent,
  TeacherMarkSubmittedEvent,
} from '../../../domain/events';
import {
  BoardLockedEvent,
  BoardModeChangedEvent,
  BoardSectionAddedEvent,
  BoardSectionRemovedEvent,
  BoardSectionUpdatedEvent,
  BoardUnlockedEvent,
  LessonCreatedEvent,
} from '../events';
import {
  CreateBoardCommand,
  DeleteBoardsByLessonIdsCommand,
  SyncBoardDocumentCommand,
} from '../../../application/commands';
import { BoardGateway } from '../../../presentation/gateways/board.gateway';

@Processor('board-events')
@Injectable()
export class BoardEventProcessor extends WorkerHost {
  private readonly logger = new Logger(BoardEventProcessor.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly boardGateway: BoardGateway,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.debug(`Processing board-event job ${job.name} (id: ${job.id})`);

    switch (job.name) {
      case LessonCreatedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.lessonId && payload?.orgId) {
          const result = await this.commandBus.execute(
            new CreateBoardCommand({
              lessonId: payload.lessonId,
              orgId: payload.orgId,
              correlationId: job.data?.correlationId ?? job.id,
            }),
          );
          if (result?.id) {
            await this.commandBus.execute(
              new SyncBoardDocumentCommand({
                action: 'create-doc',
                boardId: result.id,
                lessonId: payload.lessonId,
              }),
            );
          }
        }
        return;
      }

      case BoardModeChangedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId && payload?.mode) {
          await this.commandBus.execute(
            new SyncBoardDocumentCommand({
              action: 'switch-mode',
              boardId: payload.boardId,
              mode: payload.mode,
            }),
          );
          this.boardGateway.broadcastModeChange(payload.boardId, payload.mode);
        }
        return;
      }

      case BoardLockedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId) {
          await this.commandBus.execute(
            new SyncBoardDocumentCommand({
              action: 'set-locked',
              boardId: payload.boardId,
              isLocked: true,
            }),
          );
          this.boardGateway.broadcastLockChange(payload.boardId, true);
        }
        return;
      }

      case BoardUnlockedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId) {
          await this.commandBus.execute(
            new SyncBoardDocumentCommand({
              action: 'set-locked',
              boardId: payload.boardId,
              isLocked: false,
            }),
          );
          this.boardGateway.broadcastLockChange(payload.boardId, false);
        }
        return;
      }

      case BoardSectionAddedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId && payload?.section) {
          this.boardGateway.broadcastSectionAdded(payload.boardId, payload.section);
        }
        return;
      }

      case BoardSectionUpdatedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId && payload?.section) {
          this.boardGateway.broadcastSectionUpdated(payload.boardId, payload.section);
        }
        return;
      }

      case BoardSectionRemovedEvent.eventName: {
        const payload = job.data?.payload ?? job.data;
        if (payload?.boardId && payload?.sectionId) {
          this.boardGateway.broadcastSectionRemoved(payload.boardId, payload.sectionId);
        }
        return;
      }

      case BoardCreatedEvent.name:
      case QuestionAttachedToBoardEvent.name:
      case QuestionRemovedFromBoardEvent.name:
      case TeacherMarkSubmittedEvent.name: {
        return;
      }

      case 'ClassroomDeletedEvent': {
        const payload = job.data?.payload ?? job.data;
        const lessonIds = Array.isArray(payload?.lessonIds)
          ? payload.lessonIds
          : [];
        if (lessonIds.length > 0) {
          await this.commandBus.execute(
            new DeleteBoardsByLessonIdsCommand({ lessonIds }),
          );
        }
        return;
      }

      default:
        this.logger.warn(`Unhandled board-events job name: ${job.name}`);
    }
  }
}
