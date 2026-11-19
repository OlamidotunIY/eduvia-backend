import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { GenerateNextLessonSuggestionCommand } from './generate-next-lesson-suggestion.command';
import {
  AiJob,
  AiJobType,
  AiProvider,
  AiEntityType,
  AiJobNotFoundError,
  IAiJobRepository,
  IAiPromptTemplateRepository,
  IAiProviderFactory,
  ActiveAiJobConflictError,
} from '../../../domain';
import { AiJobDto } from '../../queries/dto/ai-job.dto';
import { parseStrictAiJson } from '../../utils/parse-ai-json.util';
import { toAiJobDto } from '../../utils/map-ai-job-dto.util';

@CommandHandler(GenerateNextLessonSuggestionCommand)
export class GenerateNextLessonSuggestionHandler
  implements ICommandHandler<GenerateNextLessonSuggestionCommand, AiJobDto>
{
  private readonly logger = new Logger(GenerateNextLessonSuggestionHandler.name);

  constructor(
    private readonly jobRepository: IAiJobRepository,
    private readonly promptTemplateRepository: IAiPromptTemplateRepository,
    private readonly aiProviderFactory: IAiProviderFactory,
    @Optional()
    @InjectQueue('ai-events')
    private readonly aiQueue?: Queue,
  ) {}

  public async execute(
    command: GenerateNextLessonSuggestionCommand,
  ): Promise<AiJobDto> {
    const { params } = command;
    const provider = params.provider ?? AiProvider.GEMINI;
    const model =
      params.model ??
      (provider === AiProvider.GEMINI ? 'gemini-2.0-flash' : 'gpt-4o');

    const inputPayload = {
      student: params.student,
      curriculum: params.curriculum,
      subject: params.subject,
      masteryGraph: params.masteryGraph,
      recentLessons: params.recentLessons ?? [],
    };

    const template = await this.promptTemplateRepository.findActiveByType(
      AiJobType.NEXT_LESSON_SUGGESTION,
    );

    let job: AiJob;
    if (params.existingJobId) {
      const existing = await this.jobRepository.findById(params.existingJobId);
      if (!existing) {
        throw new AiJobNotFoundError(params.existingJobId);
      }
      job = existing;
    } else {
      const activeJob = await this.jobRepository.findActiveJob(
        AiJobType.NEXT_LESSON_SUGGESTION,
        params.student.id,
      );
      if (activeJob) {
        throw new ActiveAiJobConflictError(
          AiJobType.NEXT_LESSON_SUGGESTION,
          params.student.id,
        );
      }

      const promptVersion = template ? template.version : 'v1.0-default';
      job = AiJob.create({
        type: AiJobType.NEXT_LESSON_SUGGESTION,
        inputPayload,
        provider,
        model,
        promptVersion,
        relatedEntityId: params.student.id,
        relatedEntityType: AiEntityType.STUDENT,
        orgId: params.orgId,
        requestedBy: params.requestedBy ?? null,
        correlationId: params.correlationId,
      });

      if (this.aiQueue && !params.sync) {
        await this.jobRepository.save(job);
        await this.aiQueue.add('ExecuteAiJob', {
          jobId: job.id.unpack(),
          type: AiJobType.NEXT_LESSON_SUGGESTION,
          orgId: params.orgId,
          correlationId: params.correlationId,
        });
        return toAiJobDto(job);
      }
    }

    job.markProcessing();
    await this.jobRepository.save(job);

    try {
      const systemPrompt = template
        ? template.systemPrompt
        : 'You are an educational curriculum recommendation engine. Analyze the student mastery graph and recommend the next optimal topic.';

      const userPrompt = template
        ? template.renderUserPrompt(inputPayload)
        : `Analyze the student's mastery graph: ${JSON.stringify(params.masteryGraph)} and recent lessons: ${JSON.stringify(params.recentLessons ?? [])}. Recommend next lesson topic for subject "${params.subject}". Return JSON with { "suggestion": { "curriculumNodeId", "nodeName", "rationale", "prerequisitesMet": true, "recommendedQuestions": [] }, "alternativeSuggestions": [] }`;

      const aiPort = this.aiProviderFactory.getProvider(provider);
      const aiResponse = await aiPort.generateText({
        prompt: userPrompt,
        systemPrompt,
        model,
        temperature: 0.1,
      });

      const parsedOutput = parseStrictAiJson(
        aiResponse.text,
        provider,
        (output) => Boolean(output.suggestion && typeof output.suggestion === 'object'),
        'Next-lesson suggestion response must include a "suggestion" object',
      );

      job.complete(parsedOutput, aiResponse.tokensUsed, params.correlationId);
      await this.jobRepository.save(job);
    } catch (err: any) {
      this.logger.error(
        `AI Next-lesson suggestion failed: ${err.message}`,
        err.stack,
      );
      job.fail(err.message, params.correlationId);
      await this.jobRepository.save(job);
      throw err;
    }

    return toAiJobDto(job);
  }
}
