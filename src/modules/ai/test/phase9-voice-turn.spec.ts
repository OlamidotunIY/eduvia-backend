import { ForbiddenException } from '@nestjs/common';
import {
  AiAuditEventType,
  AiConversation,
  AiInputMode,
  AiMessageRole,
} from '../domain';
import { OrganizationPermission } from '../../org/domain';
import { SendTeacherVoiceTurnCommand } from '../application/commands/send-teacher-voice-turn/send-teacher-voice-turn.command';
import { SendTeacherVoiceTurnHandler } from '../application/commands/send-teacher-voice-turn/send-teacher-voice-turn.handler';

describe('Phase 9 Voice Turn Handler', () => {
  it('transcribes voice input, persists voice user & assistant turns, consumes quota, and returns proposals', async () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      title: 'Voice Chat',
    });

    const conversationRepo = {
      findById: jest.fn().mockResolvedValue(conversation),
      saveWithNewMessages: jest.fn().mockResolvedValue(undefined),
    };
    const auditRepo = { save: jest.fn().mockResolvedValue(undefined) };
    const billingQueryPort = {
      getOrgBillingStatus: jest.fn().mockResolvedValue({
        canAccessAiFeatures: true,
        isSuspended: false,
        planTier: 'professional',
        maxAiModelTier: 'high',
        aiTokensRemaining: 5000,
      }),
      consumeAiTokens: jest.fn().mockResolvedValue(undefined),
    };
    const authService = {
      mintTeacherContextToken: jest.fn().mockReturnValue('signed-ctx-token'),
    };
    const aiClient = {
      runVoiceTurn: jest.fn().mockResolvedValue({
        conversationId: conversation.id.unpack(),
        transcript: 'Cancel lesson les-1 for tomorrow',
        sttProvider: 'groq',
        assistantMessage:
          'I created a pending proposal to cancel lesson les-1.',
        citations: [],
        proposalsCreated: [
          {
            proposal_id: 'prop-voice-1',
            tool_name: 'cancel_lesson',
            status: 'pending_approval',
          },
        ],
        toolExecutionsSummary: [
          { tool_name: 'cancel_lesson', status: 'proposed' },
        ],
        audioBase64: 'UklGRg==',
        audioMimeType: 'audio/wav',
        ttsProvider: 'local-wav',
        usage: {
          inputTokens: 20,
          outputTokens: 15,
          totalTokens: 35,
          estimatedCostUsd: 0,
          latencyMs: 320,
        },
        provider: 'groq',
        model: 'openai/gpt-oss-120b',
        finishReason: 'stop',
        outOfScope: false,
        summaryUpdate: null,
        correlationId: 'corr-voice-9',
      }),
    };

    const handler = new SendTeacherVoiceTurnHandler(
      conversationRepo as any,
      auditRepo as any,
      billingQueryPort as any,
      authService as any,
      aiClient as any,
    );

    const res = await handler.execute(
      new SendTeacherVoiceTurnCommand(
        'org-1',
        'teacher-1',
        conversation.id.unpack(),
        Buffer.from('TEXT:Cancel lesson les-1 for tomorrow').toString('base64'),
        'audio/webm',
        'voice.webm',
        true,
        'alloy',
        [
          OrganizationPermission.AI_ASSISTANT_USE,
          OrganizationPermission.LESSONS_MANAGE,
        ],
        'sess-1',
        'corr-voice-9',
      ),
    );

    expect(res.userMessage.role).toBe(AiMessageRole.TEACHER);
    expect(res.userMessage.inputMode).toBe(AiInputMode.VOICE);
    expect(res.userMessage.content).toBe('Cancel lesson les-1 for tomorrow');
    expect(res.assistantMessage.inputMode).toBe(AiInputMode.VOICE);
    expect(res.voiceTurn.proposalsCreated).toHaveLength(1);
    expect(res.voiceTurn.audioBase64).toBe('UklGRg==');

    expect(conversationRepo.saveWithNewMessages).toHaveBeenCalledTimes(1);
    expect(billingQueryPort.consumeAiTokens).toHaveBeenCalledWith(
      'org-1',
      35,
      'corr-voice-9',
      expect.objectContaining({ inputMode: 'voice' }),
    );
    expect(auditRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: AiAuditEventType.TURN_COMPLETED,
      }),
    );
  });

  it('rejects voice turn when organization AI token quota is exhausted', async () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      title: 'Voice Chat',
    });

    const handler = new SendTeacherVoiceTurnHandler(
      { findById: jest.fn().mockResolvedValue(conversation) } as any,
      { save: jest.fn() } as any,
      {
        getOrgBillingStatus: jest.fn().mockResolvedValue({
          canAccessAiFeatures: true,
          isSuspended: false,
          planTier: 'starter',
          maxAiModelTier: 'medium',
          aiTokensRemaining: 0,
        }),
      } as any,
      { mintTeacherContextToken: jest.fn() } as any,
      { runVoiceTurn: jest.fn() } as any,
    );

    await expect(
      handler.execute(
        new SendTeacherVoiceTurnCommand(
          'org-1',
          'teacher-1',
          conversation.id.unpack(),
          'UklGRg==',
          'audio/wav',
          'voice.wav',
          true,
          'alloy',
          [OrganizationPermission.AI_ASSISTANT_USE],
        ),
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
