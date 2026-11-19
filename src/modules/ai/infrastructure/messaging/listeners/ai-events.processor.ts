import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger, Optional } from '@nestjs/common';
import { Job } from 'bullmq';
import { CommandBus } from '@nestjs/cqrs';
import {
  IAssessmentQueryPort,
  IBoardQueryPort,
  IClassroomQueryPort,
  IUserQueryPort,
} from '@modules/shared';
import {
  AIJobCreatedEvent,
  AiJobType,
  IAiJobRepository,
} from '../../../domain';
import { GenerateReportSummaryCommand } from '../../../application/commands/generate-report-summary/generate-report-summary.command';
import { GenerateNextLessonSuggestionCommand } from '../../../application/commands/generate-next-lesson-suggestion/generate-next-lesson-suggestion.command';
import { GenerateQuestionsCommand } from '../../../application/commands/generate-questions/generate-questions.command';

@Processor('ai-events', {
  concurrency: 2,
  limiter: { max: 10, duration: 60_000 },
})
export class AiEventProcessor extends WorkerHost {
  private readonly logger = new Logger(AiEventProcessor.name);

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
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    this.logger.log(`Received event in ai-events: ${job.name}`);

    if (job.name === AIJobCreatedEvent.name) {
      const payload = job.data.payload as AIJobCreatedEvent.Payload;
      this.logger.log(
        `AI Job created: ${payload.jobId} (type: ${payload.type}, entity: ${payload.relatedEntityId})`,
      );
      return;
    }

    if (job.name === 'ExecuteAiJob') {
      const { jobId, correlationId } = job.data ?? {};
      if (!jobId || !this.jobRepository) {
        return;
      }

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

    if (job.name === 'LessonCompletedEvent') {
      const payload = job.data.payload ?? {};
      if (!payload.lessonId || !payload.orgId) {
        this.logger.warn(
          'LessonCompletedEvent missing required lessonId or orgId; skipping report summary.',
        );
        return;
      }

      this.logger.log(
        `Triggering AI report summary for completed lesson: ${payload.lessonId}`,
      );

      const lesson = this.classroomQueryPort
        ? await this.classroomQueryPort.getLessonById(payload.lessonId)
        : null;
      const classroom =
        lesson && this.classroomQueryPort
          ? await this.classroomQueryPort.getClassroomById(lesson.classroomId)
          : null;
      const board = this.boardQueryPort
        ? await this.boardQueryPort.getBoardByLessonId(payload.lessonId)
        : null;

      const teacherId = payload.teacherId ?? lesson?.coverTeacherId ?? lesson?.teacherId;
      const studentId = payload.studentId;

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
                payload.lessonId,
                studentId,
              )
            : Promise.resolve(null),
          board && this.boardQueryPort
            ? this.boardQueryPort.getStudentResponsesByBoardId(board.id)
            : Promise.resolve([]),
        ]);

      const teacherName =
        payload.teacherName ??
        (teacherUser
          ? `${teacherUser.firstName} ${teacherUser.lastName}`.trim()
          : 'Teacher');
      const studentName =
        payload.studentName ??
        (studentUser
          ? `${studentUser.firstName} ${studentUser.lastName}`.trim()
          : 'Student');

      const boardSections =
        payload.boardSections && payload.boardSections.length > 0
          ? payload.boardSections
          : boardResponses.slice(0, 10).map((resp) => ({
              type: 'student_response',
              content:
                resp.textContent ??
                resp.selectedOption ??
                (resp.teacherFeedback ? `Feedback: ${resp.teacherFeedback}` : 'Submitted work'),
            }));

      try {
        await this.commandBus.execute(
          new GenerateReportSummaryCommand({
            lessonId: payload.lessonId,
            lesson: {
              scheduledAt: payload.scheduledAt ?? lesson?.scheduledAt ?? new Date(),
              durationMins: payload.durationMins ?? lesson?.durationMins ?? 60,
              subject: payload.subject ?? classroom?.name ?? 'General',
              curriculumNodes: payload.curriculumNodes ?? [],
            },
            boardSections,
            assessmentSummary: payload.assessmentSummary ?? {
              totalMarksAwarded: assessment?.totalMarksAwarded ?? 0,
              totalMaxMarks: assessment?.totalMaxMarks ?? 0,
              scorePercent: assessment?.scorePercent ?? 0,
              questions: [],
            },
            studentName,
            teacherName,
            previousReportSummary: payload.previousReportSummary,
            orgId: payload.orgId,
            correlationId: job.data.correlationId,
          }),
        );
      } catch (err: any) {
        this.logger.error(
          `Failed to generate AI report summary for lesson ${payload.lessonId}: ${err.message}`,
          err.stack,
        );
        throw err;
      }
      return;
    }

    if (job.name === 'MasteryUpdatedEvent') {
      const payload = job.data.payload ?? {};
      if (!payload.studentId || !payload.orgId) {
        this.logger.warn(
          'MasteryUpdatedEvent missing required studentId or orgId; skipping next lesson suggestion.',
        );
        return;
      }

      this.logger.log(
        `Triggering AI next-lesson suggestion for student: ${payload.studentId}`,
      );

      const [studentUser, masteryList] = await Promise.all([
        this.userQueryPort
          ? this.userQueryPort.getUserById(payload.studentId)
          : Promise.resolve(null),
        !payload.masteryGraph && this.assessmentQueryPort
          ? this.assessmentQueryPort.getStudentMasteryList(
              payload.studentId,
              payload.orgId,
            )
          : Promise.resolve([]),
      ]);

      const masteryGraph =
        payload.masteryGraph ??
        masteryList.map((m) => ({
          nodeName: m.curriculumNodeId,
          nodeCode: m.curriculumNodeId,
          masteryLevel: m.masteryLevel,
          assessmentCount: m.assessmentCount,
          lastAssessedAt: m.lastUpdatedAt,
        }));

      try {
        await this.commandBus.execute(
          new GenerateNextLessonSuggestionCommand({
            student: {
              id: payload.studentId,
              name:
                payload.studentName ??
                (studentUser
                  ? `${studentUser.firstName} ${studentUser.lastName}`.trim()
                  : 'Student'),
              gradeLevel: payload.gradeLevel,
              countryCode: payload.countryCode,
            },
            curriculum: {
              name: payload.curriculumName ?? 'Standard Curriculum',
              shortCode: payload.curriculumCode,
            },
            subject: payload.subject ?? 'General',
            masteryGraph,
            recentLessons: payload.recentLessons ?? [],
            orgId: payload.orgId,
            correlationId: job.data.correlationId,
            sync: true,
          }),
        );
      } catch (err: any) {
        this.logger.error(
          `Failed to generate next-lesson suggestion for student ${payload.studentId}: ${err.message}`,
          err.stack,
        );
        throw err;
      }
      return;
    }
  }
}
