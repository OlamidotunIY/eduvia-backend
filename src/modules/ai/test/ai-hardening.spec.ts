import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiEntityType,
  AiJob,
  AiJobNotFoundError,
  AiJobStatus,
  AiJobType,
  AiProvider,
  AiProviderError,
} from '../domain';
import { GetAiJobByIdHandler } from '../application/queries/get-ai-job-by-id/get-ai-job-by-id.handler';
import { GetAiJobByIdQuery } from '../application/queries/get-ai-job-by-id/get-ai-job-by-id.query';
import { CancelAiJobHandler } from '../application/commands/cancel-ai-job/cancel-ai-job.handler';
import { CancelAiJobCommand } from '../application/commands/cancel-ai-job/cancel-ai-job.command';
import { GenerateQuestionsHandler } from '../application/commands/generate-questions/generate-questions.handler';
import { GenerateQuestionsCommand } from '../application/commands/generate-questions/generate-questions.command';
import { PlatformSuperAdminGuard } from '../presentation/guards/platform-super-admin.guard';
import { AiService } from '../presentation/services/ai.service';
import { OpenAiAdapter } from '../infrastructure/services/openai.adapter';
import { GeminiAdapter } from '../infrastructure/services/gemini.adapter';

describe('AiModule Security & Async Hardening', () => {
  const makeJob = (overrides?: { orgId?: string; requestedBy?: string | null }) =>
    AiJob.create({
      type: AiJobType.QUESTION_GENERATION,
      inputPayload: { topic: 'Algebra' },
      provider: AiProvider.OPENAI,
      model: 'gpt-4o',
      promptVersion: 'v1',
      relatedEntityId: 'node-1',
      relatedEntityType: AiEntityType.CURRICULUM_NODE,
      orgId: overrides?.orgId ?? 'org-1',
      requestedBy: overrides?.requestedBy ?? 'teacher-1',
    });

  describe('GetAiJobByIdHandler & CancelAiJobHandler tenant & ownership checks', () => {
    it('rejects cross-tenant access with AiJobNotFoundError', async () => {
      const job = makeJob({ orgId: 'org-1', requestedBy: 'teacher-1' });
      const repo: any = {
        findById: jest.fn().mockResolvedValue(job),
        save: jest.fn(),
      };

      const getHandler = new GetAiJobByIdHandler(repo);
      const cancelHandler = new CancelAiJobHandler(repo);

      await expect(
        getHandler.execute(
          new GetAiJobByIdQuery(job.id.unpack(), 'org-2', 'teacher-1', false),
        ),
      ).rejects.toThrow(AiJobNotFoundError);

      await expect(
        cancelHandler.execute(
          new CancelAiJobCommand(job.id.unpack(), 'org-2', 'teacher-1', false),
        ),
      ).rejects.toThrow(AiJobNotFoundError);
    });

    it('enforces creator ownership when enforceOwnership is true', async () => {
      const job = makeJob({ orgId: 'org-1', requestedBy: 'teacher-1' });
      const repo: any = {
        findById: jest.fn().mockResolvedValue(job),
        save: jest.fn(),
      };

      const getHandler = new GetAiJobByIdHandler(repo);
      const cancelHandler = new CancelAiJobHandler(repo);

      await expect(
        getHandler.execute(
          new GetAiJobByIdQuery(job.id.unpack(), 'org-1', 'teacher-2', true),
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        cancelHandler.execute(
          new CancelAiJobCommand(job.id.unpack(), 'org-1', 'teacher-2', true),
        ),
      ).rejects.toThrow(ForbiddenException);

      // Owner can read
      const owned = await getHandler.execute(
        new GetAiJobByIdQuery(job.id.unpack(), 'org-1', 'teacher-1', true),
      );
      expect(owned.id).toBe(job.id.unpack());

      // Org-wide manager can read when enforceOwnership=false
      const managerRead = await getHandler.execute(
        new GetAiJobByIdQuery(job.id.unpack(), 'org-1', 'admin-1', false),
      );
      expect(managerRead.id).toBe(job.id.unpack());
    });
  });

  describe('PlatformSuperAdminGuard', () => {
    it('blocks non-super-admins and allows super-admins', async () => {
      const mockPort: any = {
        isPlatformSuperAdmin: jest
          .fn()
          .mockResolvedValueOnce(false)
          .mockResolvedValueOnce(true),
      };
      const guard = new PlatformSuperAdminGuard(mockPort);

      const makeCtx = (userId?: string): any => ({
        switchToHttp: () => ({
          getRequest: () => ({ user: userId ? { userId } : undefined }),
        }),
      });

      await expect(guard.canActivate(makeCtx('teacher-1'))).rejects.toThrow(
        ForbiddenException,
      );
      await expect(guard.canActivate(makeCtx('super-admin-1'))).resolves.toBe(
        true,
      );
    });
  });

  describe('OpenAiAdapter & GeminiAdapter production mock prevention', () => {
    const originalNodeEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalNodeEnv;
    });

    it('throws AiProviderError instead of mock fallback in production when key missing', async () => {
      process.env.NODE_ENV = 'production';
      const config = new ConfigService({
        NODE_ENV: 'production',
        AI_ALLOW_MOCK_FALLBACK: 'false',
      });

      const openai = new OpenAiAdapter(config);
      const gemini = new GeminiAdapter(config);

      await expect(
        openai.generateText({ prompt: 'Generate questions' }),
      ).rejects.toThrow(AiProviderError);
      await expect(
        gemini.generateText({ prompt: 'Generate questions' }),
      ).rejects.toThrow(AiProviderError);
    });

    it('returns deterministic mock response in test env when key missing', async () => {
      process.env.NODE_ENV = 'test';
      const config = new ConfigService({ NODE_ENV: 'test' });
      const openai = new OpenAiAdapter(config);

      const res = await openai.generateText({
        prompt: 'Generate questions for curriculumNodeAlgebra',
      });
      expect(res.provider).toBe(AiProvider.OPENAI);
      expect(JSON.parse(res.text).questions).toBeInstanceOf(Array);
    });
  });

  describe('AiService billing gating & async BullMQ queuing', () => {
    it('blocks AI generation when org plan disables AI features', async () => {
      const commandBus: any = { execute: jest.fn() };
      const queryBus: any = { execute: jest.fn() };
      const billingPort: any = {
        getOrgBillingStatus: jest.fn().mockResolvedValue({
          orgId: 'org-free',
          billingModel: 'org',
          planTier: 'free',
          status: 'active',
          canAccessAiFeatures: false,
          isSuspended: false,
          seatCount: 1,
        }),
      };

      const service = new AiService(commandBus, queryBus, billingPort);
      await expect(
        service.generateQuestions('org-free', 'teacher-1', {
          curriculumNode: { id: 'n1', name: 'Fractions', code: 'M-1' },
          curriculumProfile: { name: 'UK' },
          subject: 'Math',
          questionType: 'mcq',
          difficultyLevel: 1,
          count: 2,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(commandBus.execute).not.toHaveBeenCalled();
    });

    it('enqueues QUEUED AIJob when BullMQ ai-events queue is injected', async () => {
      const jobRepo: any = {
        findActiveJob: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue(undefined),
      };
      const templateRepo: any = {
        findActiveByType: jest.fn().mockResolvedValue(null),
      };
      const providerFactory: any = { getProvider: jest.fn() };
      const queue: any = { add: jest.fn().mockResolvedValue({ id: 'q-1' }) };

      const handler = new GenerateQuestionsHandler(
        jobRepo,
        templateRepo,
        providerFactory,
        queue,
      );

      const result = await handler.execute(
        new GenerateQuestionsCommand({
          curriculumNode: { id: 'node-1', name: 'Fractions', code: 'M-1' },
          curriculumProfile: { name: 'UK' },
          subject: 'Math',
          questionType: 'mcq',
          difficultyLevel: 2,
          count: 3,
          orgId: 'org-1',
          requestedBy: 'teacher-1',
        }),
      );

      expect(result.status).toBe(AiJobStatus.QUEUED);
      expect(queue.add).toHaveBeenCalledWith(
        'ExecuteAiJob',
        expect.objectContaining({
          jobId: result.id,
          type: AiJobType.QUESTION_GENERATION,
          orgId: 'org-1',
        }),
      );
      expect(providerFactory.getProvider).not.toHaveBeenCalled();
    });

    it('fails job cleanly when LLM returns malformed JSON in sync execution', async () => {
      const jobRepo: any = {
        findActiveJob: jest.fn().mockResolvedValue(null),
        save: jest.fn().mockResolvedValue(undefined),
      };
      const templateRepo: any = {
        findActiveByType: jest.fn().mockResolvedValue(null),
      };
      const providerFactory: any = {
        getProvider: jest.fn().mockReturnValue({
          generateText: jest.fn().mockResolvedValue({
            text: 'not valid json',
            tokensUsed: 10,
            model: 'gpt-4o',
            provider: AiProvider.OPENAI,
          }),
        }),
      };

      const handler = new GenerateQuestionsHandler(
        jobRepo,
        templateRepo,
        providerFactory,
      );

      await expect(
        handler.execute(
          new GenerateQuestionsCommand({
            curriculumNode: { id: 'node-1', name: 'Fractions', code: 'M-1' },
            curriculumProfile: { name: 'UK' },
            subject: 'Math',
            questionType: 'mcq',
            difficultyLevel: 2,
            count: 3,
            orgId: 'org-1',
            sync: true,
          }),
        ),
      ).rejects.toThrow(AiProviderError);
      expect(jobRepo.save).toHaveBeenCalledTimes(2);
    });
  });
});
