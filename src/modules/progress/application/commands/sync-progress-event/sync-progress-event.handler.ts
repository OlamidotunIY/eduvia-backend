import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, Optional } from '@nestjs/common';
import { SyncProgressEventCommand } from './sync-progress-event.command';
import {
  IAssessmentQueryPort,
  IBoardQueryPort,
  IClassroomQueryPort,
} from '@modules/shared';
import {
  CreateLessonReportCommand,
  AttachAiSummaryCommand,
  UpdateStudentProgressSummaryCommand,
} from '../../commands';
import { ILessonReportRepository, LessonReportId } from '../../../domain';

@CommandHandler(SyncProgressEventCommand)
export class SyncProgressEventHandler
  implements ICommandHandler<SyncProgressEventCommand, void>
{
  private readonly logger = new Logger(SyncProgressEventHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly reportRepository: ILessonReportRepository,
    @Optional()
    @Inject(IAssessmentQueryPort)
    private readonly assessmentQueryPort?: IAssessmentQueryPort,
    @Optional()
    @Inject(IBoardQueryPort)
    private readonly boardQueryPort?: IBoardQueryPort,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
  ) {}

  async execute(command: SyncProgressEventCommand): Promise<void> {
    const { payload } = command;
    try {
      const data = payload.data ?? {};
      switch (payload.type) {
        case 'lesson-completed': {
          const { lessonId, orgId, classroomId, teacherId, studentId } = data;
          if (!lessonId || !orgId) return;

          let topicNodeIds: string[] = [];
          if (this.boardQueryPort) {
            const board = await this.boardQueryPort.getBoardByLessonId(lessonId);
            if (board) {
              // Topics could be fetched from board plan if exposed
            }
          }

          let totalQuestionsAttempted = 0;
          let totalQuestionsCorrect = 0;
          let totalMarksAwarded: number | null = null;
          let totalMaxMarks = 0;
          let scorePercent: number | null = null;

          if (this.assessmentQueryPort && studentId) {
            const assessment =
              await this.assessmentQueryPort.getAssessmentByLessonAndStudent(
                lessonId,
                studentId,
              );
            if (assessment) {
              totalMaxMarks = assessment.totalMaxMarks;
              totalMarksAwarded = assessment.totalMarksAwarded;
              scorePercent = assessment.scorePercent;
            }
          }

          await this.commandBus.execute(
            new CreateLessonReportCommand({
              lessonId,
              orgId,
              classroomId: classroomId || 'default-classroom',
              teacherId: teacherId || 'default-teacher',
              studentId: studentId || 'default-student',
              topicNodeIds,
              totalQuestionsAttempted,
              totalQuestionsCorrect,
              totalMarksAwarded,
              totalMaxMarks,
              scorePercent,
              correlationId: payload.correlationId,
            }),
          );
          break;
        }

        case 'mastery-updated': {
          const { studentId, orgId, subjectId, masteryLevel } = data;
          if (!studentId || !orgId) return;

          const normalizedMastery =
            typeof masteryLevel === 'number'
              ? masteryLevel >= 0 && masteryLevel <= 1
                ? Number((masteryLevel * 100).toFixed(1))
                : masteryLevel
              : null;

          await this.commandBus.execute(
            new UpdateStudentProgressSummaryCommand({
              studentId,
              orgId,
              subjectId: subjectId || 'general',
              overallMasteryLevel: normalizedMastery,
            }),
          );
          break;
        }

        case 'ai-job-completed': {
          if (data.type === 'report_summary' && data.relatedEntityId) {
            let report = await this.reportRepository.findByLessonId(
              data.relatedEntityId,
            );
            if (!report) {
              report = await this.reportRepository.findById(
                LessonReportId.from(data.relatedEntityId),
              );
            }

            if (report && data.output?.summary) {
              await this.commandBus.execute(
                new AttachAiSummaryCommand({
                  reportId: report.id.unpack(),
                  aiGeneratedSummary: data.output.summary,
                  correlationId: payload.correlationId,
                }),
              );
            }
          }
          break;
        }

        case 'classroom-deleted': {
          const classroomId = data.classroomId;
          const lessonIds = Array.isArray(data.lessonIds) ? data.lessonIds : [];
          if (classroomId) {
            await this.reportRepository.deleteByClassroomId(classroomId, lessonIds);
          }
          break;
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to process progress event ${payload.type}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
