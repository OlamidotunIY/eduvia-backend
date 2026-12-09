import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, Optional } from '@nestjs/common';
import { SyncAssessmentEventCommand } from './sync-assessment-event.command';
import {
  IAssessmentRepository,
  IMasteryRecordRepository,
  MasteryRecord,
} from '../../../domain';
import { IBoardQueryPort } from '@modules/shared';
import { CreateAssessmentCommand } from '../create-assessment/create-assessment.command';

@CommandHandler(SyncAssessmentEventCommand)
export class SyncAssessmentEventHandler
  implements ICommandHandler<SyncAssessmentEventCommand, void>
{
  private readonly logger = new Logger(SyncAssessmentEventHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly assessmentRepository: IAssessmentRepository,
    private readonly masteryRecordRepository: IMasteryRecordRepository,
    @Optional()
    @Inject(IBoardQueryPort)
    private readonly boardQueryPort?: IBoardQueryPort,
  ) {}

  async execute(command: SyncAssessmentEventCommand): Promise<void> {
    const { payload } = command;
    try {
      switch (payload.type) {
        case 'submission': {
          if (!this.boardQueryPort) return;
          const { boardId, studentId } = payload.data ?? {};
          if (!boardId || !studentId) return;

          const board = await this.boardQueryPort.getBoardById(boardId);
          if (!board || board.mode !== 'assignment') return;

          const assignmentQuestions = await this.boardQueryPort.getBoardQuestions(board.id);
          const assignmentQuestionIds = assignmentQuestions
            .filter((q) => q.mode === 'assignment')
            .map((q) => q.id);
          if (assignmentQuestionIds.length === 0) return;

          const responses = await this.boardQueryPort.getStudentResponsesByBoardId(board.id);
          const submittedIds = new Set(
            responses
              .filter((r) => r.studentId === studentId)
              .map((r) => r.boardQuestionId),
          );

          if (!assignmentQuestionIds.every((id) => submittedIds.has(id))) {
            return;
          }

          const existing = await this.assessmentRepository.findByLessonAndStudent(
            board.lessonId,
            studentId,
          );
          if (existing) return;

          await this.commandBus.execute(
            new CreateAssessmentCommand({
              orgId: board.orgId,
              lessonId: board.lessonId,
              boardId: board.id,
              studentId,
              correlationId: payload.correlationId,
            }),
          );
          break;
        }

        case 'finalized': {
          const { studentId, scorePercent, curriculumNodeId, orgId, lessonId } = payload.data ?? {};
          if (!curriculumNodeId || !orgId || !studentId) return;

          let record = await this.masteryRecordRepository.findByStudentAndNode(
            studentId,
            curriculumNodeId,
            orgId,
          );

          if (!record) {
            record = MasteryRecord.create(
              {
                studentId,
                curriculumNodeId,
                orgId,
              },
              payload.correlationId,
            );
          }

          record.updateFromAssessment(
            scorePercent,
            lessonId,
            payload.correlationId,
          );
          await this.masteryRecordRepository.save(record);
          break;
        }

        case 'lesson-completed': {
          this.logger.debug(`Lesson completed event received in assessment: ${payload.data?.lessonId}`);
          break;
        }

        case 'classroom-deleted': {
          const lessonIds = Array.isArray(payload.data?.lessonIds)
            ? payload.data.lessonIds
            : [];
          if (lessonIds.length > 0) {
            await this.assessmentRepository.deleteByLessonIds(lessonIds);
          }
          break;
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to process assessment event ${payload.type}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
