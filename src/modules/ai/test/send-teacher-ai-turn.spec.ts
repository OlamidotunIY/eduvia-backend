import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiConversation,
  AiConversationNotFoundError,
  AiInputMode,
  AiMessageRole,
} from '../domain';
import { SendTeacherAiTurnCommand } from '../application/commands/send-teacher-ai-turn/send-teacher-ai-turn.command';
import { SendTeacherAiTurnHandler } from '../application/commands/send-teacher-ai-turn/send-teacher-ai-turn.handler';
import { AiServiceAuthService } from '../infrastructure/services/ai-service-auth.service';

describe('SendTeacherAiTurnHandler', () => {
  const makeConfig = () =>
    ({
      get: jest.fn().mockReturnValue(undefined),
    }) as unknown as ConfigService;

  it('persists teacher message, delegates turn to eduvia-ai, updates summary & audit log', async () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
    });
    const conversationRepo: any = {
      findById: jest.fn().mockResolvedValue(conversation),
      saveWithNewMessages: jest.fn().mockResolvedValue(undefined),
    };
    const auditRepo: any = {
      save: jest.fn().mockResolvedValue(undefined),
    };
    const billingPort: any = {
      getOrgBillingStatus: jest.fn().mockResolvedValue({
        canAccessAiFeatures: true,
        isSuspended: false,
        planTier: 'pro',
        aiTokensRemaining: 100000,
        maxAiModelTier: 'high',
      }),
      consumeAiTokens: jest.fn().mockResolvedValue({
        orgId: 'org-1',
        tokensConsumed: 180,
      }),
    };
    const authService = new AiServiceAuthService(makeConfig());
    const aiClient: any = {
      runTurn: jest.fn().mockResolvedValue({
        conversationId: conversation.id.unpack(),
        assistantMessage: 'Here is your classroom summary.',
        citations: [],
        proposalsCreated: [],
        toolExecutionsSummary: [{ tool_name: 'list_classrooms', status: 'succeeded' }],
        usage: {
          inputTokens: 120,
          outputTokens: 60,
          totalTokens: 180,
          estimatedCostUsd: 0.001,
          latencyMs: 320,
        },
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
        finishReason: 'stop',
        outOfScope: false,
        summaryUpdate: 'Reviewed Algebra classrooms.',
        correlationId: 'corr-123',
      }),
    };

    const handler = new SendTeacherAiTurnHandler(
      conversationRepo,
      auditRepo,
      billingPort,
      authService,
      aiClient,
    );

    const result = await handler.execute(
      new SendTeacherAiTurnCommand(
        'org-1',
        'teacher-1',
        conversation.id.unpack(),
        'Summarize my classrooms',
        AiInputMode.TEXT,
        ['ai:assistant:use'],
        'sess-1',
        {},
        'corr-123',
      ),
    );

    expect(result.userMessage.role).toBe(AiMessageRole.TEACHER);
    expect(result.assistantMessage.role).toBe(AiMessageRole.ASSISTANT);
    expect(result.assistantMessage.content).toBe(
      'Here is your classroom summary.',
    );
    expect(conversation.summary).toBe('Reviewed Algebra classrooms.');
    expect(conversationRepo.saveWithNewMessages).toHaveBeenCalledTimes(2);
    expect(auditRepo.save).toHaveBeenCalledTimes(1);
    expect(aiClient.runTurn).toHaveBeenCalledTimes(1);
    expect(billingPort.consumeAiTokens).toHaveBeenCalledWith(
      'org-1',
      180,
      'corr-123',
      expect.objectContaining({
        provider: 'gemini',
        model: 'gemini-4-hydrogen',
      }),
    );
  });

  it('rejects cross-teacher conversation access and missing conversation', async () => {
    const otherConversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-other',
    });
    const conversationRepo: any = {
      findById: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(otherConversation),
    };
    const handler = new SendTeacherAiTurnHandler(
      conversationRepo,
      { save: jest.fn() } as any,
      {
        getOrgBillingStatus: jest.fn().mockResolvedValue({
          canAccessAiFeatures: true,
          isSuspended: false,
          planTier: 'pro',
        }),
      } as any,
      new AiServiceAuthService(makeConfig()),
      { runTurn: jest.fn() } as any,
    );

    await expect(
      handler.execute(
        new SendTeacherAiTurnCommand('org-1', 'teacher-1', 'missing-id', 'Hi'),
      ),
    ).rejects.toThrow(AiConversationNotFoundError);

    await expect(
      handler.execute(
        new SendTeacherAiTurnCommand(
          'org-1',
          'teacher-1',
          otherConversation.id.unpack(),
          'Hi',
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
