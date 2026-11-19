import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { CommandBus } from '@nestjs/cqrs';
import { Optional, Inject } from '@nestjs/common';
import { IBoardQueryPort } from '@modules/shared';
import { CreateAssessmentCommand } from '../../../application/commands';
import { AssessmentSubmissionProcessor } from './assessment-submission.processor';
import { AssessmentFinalizedProcessor } from './assessment-finalized.processor';

@Processor('assessment-events')
export class AssessmentEventProcessor extends WorkerHost {
  constructor(
    private readonly commandBus: CommandBus,
    @Optional()
    @Inject(IBoardQueryPort)
    private readonly boardQueryPort?: IBoardQueryPort,
    @Optional()
    private readonly submissionProcessor?: AssessmentSubmissionProcessor,
    @Optional()
    private readonly finalizedProcessor?: AssessmentFinalizedProcessor,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<void> {
    if (job.name === 'StudentResponseSubmittedEvent' && this.submissionProcessor) {
      await this.submissionProcessor.process(job);
      return;
    }

    if (job.name === 'AssessmentFinalizedEvent' && this.finalizedProcessor) {
      await this.finalizedProcessor.process(job);
      return;
    }

    if (job.name === 'LessonCompletedEvent') {
      const payload = job.data.payload;
      const { lessonId, orgId } = payload;

      if (!this.boardQueryPort) return;

      const board = await this.boardQueryPort.getBoardByLessonId(lessonId);
      if (!board) return;

      const responses = await this.boardQueryPort.getStudentResponsesByBoardId(
        board.id,
      );
      const studentIds = Array.from(
        new Set(responses.map((response) => response.studentId)),
      );

      for (const studentId of studentIds) {
        await this.commandBus.execute(
          new CreateAssessmentCommand({
            orgId,
            lessonId,
            boardId: board.id,
            studentId,
            correlationId: job.data.correlationId,
          }),
        );
      }
    }
  }
}
