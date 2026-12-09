import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, Optional } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { GenerateQuestionsCommand } from './generate-questions.command';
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

@CommandHandler(GenerateQuestionsCommand)
export class GenerateQuestionsHandler
  implements ICommandHandler<GenerateQuestionsCommand, AiJobDto>
{
  private readonly logger = new Logger(GenerateQuestionsHandler.name);

  constructor(
    private readonly jobRepository: IAiJobRepository,
    private readonly promptTemplateRepository: IAiPromptTemplateRepository,
    private readonly aiProviderFactory: IAiProviderFactory,
    @Optional()
    @InjectQueue('ai-events')
    private readonly aiQueue?: Queue,
  ) {}

  public async execute(command: GenerateQuestionsCommand): Promise<AiJobDto> {
    const { params } = command;
    const provider = params.provider ?? AiProvider.OPENAI;
    const model =
      params.model ??
      (provider === AiProvider.OPENAI ? 'gpt-4o' : 'gemini-2.0-flash');

    const inputPayload = {
      curriculumNode: params.curriculumNode,
      curriculumProfile: params.curriculumProfile,
      subject: params.subject,
      questionType: params.questionType,
      difficultyLevel: params.difficultyLevel,
      count: params.count,
      existingQuestions: params.existingQuestions ?? [],
    };

    const template = await this.promptTemplateRepository.findActiveByType(
      AiJobType.QUESTION_GENERATION,
    );

    let job: AiJob;
    if (params.existingJobId) {
      const existing = await this.jobRepository.findById(params.existingJobId);
      if (!existing) {
        throw new AiJobNotFoundError(params.existingJobId);
      }
      job = existing;
    } else {
      // 1. Check for active job
      const activeJob = await this.jobRepository.findActiveJob(
        AiJobType.QUESTION_GENERATION,
        params.curriculumNode.id,
      );
      if (activeJob) {
        throw new ActiveAiJobConflictError(
          AiJobType.QUESTION_GENERATION,
          params.curriculumNode.id,
        );
      }

      const promptVersion = template ? template.version : 'v1.0-default';
      job = AiJob.create({
        type: AiJobType.QUESTION_GENERATION,
        inputPayload,
        provider,
        model,
        promptVersion,
        relatedEntityId: params.curriculumNode.id,
        relatedEntityType: AiEntityType.CURRICULUM_NODE,
        orgId: params.orgId,
        requestedBy: params.requestedBy ?? null,
        correlationId: params.correlationId,
      });

      if (this.aiQueue && !params.sync) {
        await this.jobRepository.save(job);
        await this.aiQueue.add('ExecuteAiJob', {
          jobId: job.id.unpack(),
          type: AiJobType.QUESTION_GENERATION,
          orgId: params.orgId,
          correlationId: params.correlationId,
        });
        return toAiJobDto(job);
      }
    }

    job.markProcessing();
    await this.jobRepository.save(job);

    try {
      // Generate questions via AI Provider
      const systemPrompt = template
        ? template.systemPrompt
        : 'You are an expert curriculum-aligned educational assessment specialist. Return JSON with key "questions" containing an array of generated questions.';

      const userPrompt = template
        ? template.renderUserPrompt(inputPayload)
        : `Generate ${params.count} questions for curriculum node "${params.curriculumNode.name}" (${params.curriculumNode.code}), subject "${params.subject}", difficulty level ${params.difficultyLevel}, question type "${params.questionType}". Return JSON: { "questions": [...] }`;

      const aiPort = this.aiProviderFactory.getProvider(provider);
      const aiResponse = await aiPort.generateText({
        prompt: userPrompt,
        systemPrompt,
        model,
        temperature: 0.2,
      });

      const parsedOutput = parseStrictAiJson(
        aiResponse.text,
        provider,
        (output) => Array.isArray(output.questions),
        'Question generation response must include a "questions" array',
      );

      job.complete(parsedOutput, aiResponse.tokensUsed, params.correlationId);
      await this.jobRepository.save(job);
    } catch (err: any) {
      this.logger.error(`AI Question generation failed: ${err.message}`, err.stack);
      job.fail(err.message, params.correlationId);
      await this.jobRepository.save(job);
      throw err;
    }

    return toAiJobDto(job);
  }
}
