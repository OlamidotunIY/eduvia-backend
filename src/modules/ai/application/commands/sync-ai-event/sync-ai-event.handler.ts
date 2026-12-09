import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, Logger, Optional } from '@nestjs/common';
import { SyncAiEventCommand } from './sync-ai-event.command';
import {
  IAssessmentQueryPort,
  IBoardQueryPort,
  IClassroomQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import { AiJobType, IAiJobRepository } from '../../../domain';
import { GenerateReportSummaryCommand } from '../generate-report-summary/generate-report-summary.command';
import { GenerateNextLessonSuggestionCommand } from '../generate-next-lesson-suggestion/generate-next-lesson-suggestion.command';
import { GenerateQuestionsCommand } from '../generate-questions/generate-questions.command';

@CommandHandler(SyncAiEventCommand)
export class SyncAiEventHandler
  implements ICommandHandler<SyncAiEventCommand, void>
{
  private readonly logger = new Logger(SyncAiEventHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    @Optional()
    private readonly jobRepository?: IAiJobRepository,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
    @Optional()
    @Inject(IBoardQueryPort)
    private readonly boardQueryPort?: IBoardQueryPort,
    @Optional()
    @Inject(IAssessmentQueryPort)
    private readonly assessmentQueryPort?: IAssessmentQueryPort,
    @Optional()
    @Inject(IUserQueryPort)
    private readonly userQueryPort?: IUserQueryPort,
  ) {}

  async execute(command: SyncAiEventCommand): Promise<void> {
    const { payload } = command;
    const { type, data, correlationId } = payload;

    try {
      if (type === 'AIJobCreatedEvent') {
        this.logger.log(
          `AI Job created: ${data.jobId} (type: ${data.type}, entity: ${data.relatedEntityId})`,
        );
        return;
      }

      if (type === 'ExecuteAiJob') {
        const { jobId } = data ?? {};
        if (!jobId || !this.jobRepository) return;

        const aiJob = await this.jobRepository.findById(jobId);
        if (!aiJob) {
          this.logger.warn(`ExecuteAiJob skipped: AIJob ${jobId} not found`);
          return;
        }

        const input = aiJob.inputPayload as Record<string, any>;
        if (aiJob.type === AiJobType.QUESTION_GENERATION) {
          await this.commandBus.execute(
            new GenerateQuestionsCommand({
              curriculumNode: input.curriculumNode,
              curriculumProfile: input.curriculumProfile,
              subject: input.subject,
              questionType: input.questionType,
              difficultyLevel: input.difficultyLevel,
              count: input.count,
              existingQuestions: input.existingQuestions,
              orgId: aiJob.orgId,
              requestedBy: aiJob.requestedBy ?? undefined,
              provider: aiJob.provider,
              model: aiJob.model,
              correlationId,
              sync: true,
              existingJobId: aiJob.id.unpack(),
            }),
          );
          return;
        }

        if (aiJob.type === AiJobType.NEXT_LESSON_SUGGESTION) {
          await this.commandBus.execute(
            new GenerateNextLessonSuggestionCommand({
              student: input.student,
              curriculum: input.curriculum,
              subject: input.subject,
              masteryGraph: input.masteryGraph,
              recentLessons: input.recentLessons,
              orgId: aiJob.orgId,
              requestedBy: aiJob.requestedBy ?? undefined,
              provider: aiJob.provider,
              model: aiJob.model,
              correlationId,
              sync: true,
              existingJobId: aiJob.id.unpack(),
            }),
          );
          return;
        }

        return;
      }

      if (type === 'LessonCompletedEvent') {
        if (!data.lessonId || !data.orgId) {
          this.logger.warn(
            'LessonCompletedEvent missing required lessonId or orgId; skipping report summary.',
          );
          return;
        }

        this.logger.log(
          `Triggering AI report summary for completed lesson: ${data.lessonId}`,
        );

        const lesson = this.classroomQueryPort
          ? await this.classroomQueryPort.getLessonById(data.lessonId)
          : null;
        const classroom =
          lesson && this.classroomQueryPort
            ? await this.classroomQueryPort.getClassroomById(lesson.classroomId)
            : null;
        const board = this.boardQueryPort
          ? await this.boardQueryPort.getBoardByLessonId(data.lessonId)
          : null;

        const teacherId = data.teacherId ?? lesson?.coverTeacherId ?? lesson?.teacherId;
        const studentId = data.studentId;

        const [teacherUser, studentUser, assessment, boardResponses] =
          await Promise.all([
            teacherId && this.userQueryPort
              ? this.userQueryPort.getUserById(teacherId)
              : Promise.resolve(null),
            studentId && this.userQueryPort
              ? this.userQueryPort.getUserById(studentId)
              : Promise.resolve(null),
            studentId && this.assessmentQueryPort
              ? this.assessmentQueryPort.getAssessmentByLessonAndStudent(
                  data.lessonId,
                  studentId,
                )
              : Promise.resolve(null),
            board && this.boardQueryPort
              ? this.boardQueryPort.getStudentResponsesByBoardId(board.id)
              : Promise.resolve([]),
          ]);

        const teacherName =
          data.teacherName ??
          (teacherUser
            ? `${teacherUser.firstName} ${teacherUser.lastName}`.trim()
            : 'Teacher');
        const studentName =
          data.studentName ??
          (studentUser
            ? `${studentUser.firstName} ${studentUser.lastName}`.trim()
            : 'Student');

        const boardSections =
          data.boardSections && data.boardSections.length > 0
            ? data.boardSections
            : boardResponses.slice(0, 10).map((resp) => ({
                type: 'student_response',
                content:
                  resp.textContent ??
                  resp.selectedOption ??
                  (resp.teacherFeedback ? `Feedback: ${resp.teacherFeedback}` : 'Submitted work'),
              }));

        await this.commandBus.execute(
          new GenerateReportSummaryCommand({
            lessonId: data.lessonId,
            lesson: {
              scheduledAt: data.scheduledAt ?? lesson?.scheduledAt ?? new Date(),
              durationMins: data.durationMins ?? lesson?.durationMins ?? 60,
              subject: data.subject ?? classroom?.name ?? 'General',
              curriculumNodes: data.curriculumNodes ?? [],
            },
            boardSections,
            assessmentSummary: data.assessmentSummary ?? {
              totalMarksAwarded: assessment?.totalMarksAwarded ?? 0,
              totalMaxMarks: assessment?.totalMaxMarks ?? 0,
              scorePercent: assessment?.scorePercent ?? 0,
              questions: [],
            },
            studentName,
            teacherName,
            previousReportSummary: data.previousReportSummary,
            orgId: data.orgId,
            correlationId,
          }),
        );
        return;
      }

      if (type === 'MasteryUpdatedEvent') {
        if (!data.studentId || !data.orgId) {
          this.logger.warn(
            'MasteryUpdatedEvent missing required studentId or orgId; skipping next lesson suggestion.',
          );
          return;
        }

        this.logger.log(
          `Triggering AI next-lesson suggestion for student: ${data.studentId}`,
        );

        const [studentUser, masteryList] = await Promise.all([
          this.userQueryPort
            ? this.userQueryPort.getUserById(data.studentId)
            : Promise.resolve(null),
          !data.masteryGraph && this.assessmentQueryPort
            ? this.assessmentQueryPort.getStudentMasteryList(
                data.studentId,
                data.orgId,
              )
            : Promise.resolve([]),
        ]);

        const masteryGraph =
          data.masteryGraph ??
          masteryList.map((m) => ({
            nodeName: m.curriculumNodeId,
            nodeCode: m.curriculumNodeId,
            masteryLevel: m.masteryLevel,
            assessmentCount: m.assessmentCount,
            lastAssessedAt: m.lastUpdatedAt,
          }));

        await this.commandBus.execute(
          new GenerateNextLessonSuggestionCommand({
            student: {
              id: data.studentId,
              name:
                data.studentName ??
                (studentUser
                  ? `${studentUser.firstName} ${studentUser.lastName}`.trim()
                  : 'Student'),
              gradeLevel: data.gradeLevel,
              countryCode: data.countryCode,
            },
            curriculum: {
              name: data.curriculumName ?? 'Standard Curriculum',
              shortCode: data.curriculumCode,
            },
            subject: data.subject ?? 'General',
            masteryGraph,
            recentLessons: data.recentLessons ?? [],
            orgId: data.orgId,
            correlationId,
            sync: true,
          }),
        );
        return;
      }
    } catch (error) {
      this.logger.error(
        `Failed to process AI event ${type}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
