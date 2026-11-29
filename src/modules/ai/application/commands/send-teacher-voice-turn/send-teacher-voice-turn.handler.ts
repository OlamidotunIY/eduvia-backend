import { ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { IBillingQueryPort } from '@modules/shared';
import { v4 as uuidv4 } from 'uuid';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  AiConversationNotFoundError,
  AiInputMode,
  AiMessageRole,
  IAiAuditLogRepository,
  IAiConversationRepository,
} from '../../../domain';
import {
  AiServiceAuthService,
  EduviaAiClientService,
  VoiceTurnRemoteResponse,
} from '../../../infrastructure/services';
import {
  AiConversationSummaryDto,
  AiMessageDto,
  mapAiConversationSummaryToDto,
  mapAiMessageToDto,
} from '../../queries/dto';
import { GetAiToolsCatalogQuery } from '../../queries/get-ai-tools-catalog/get-ai-tools-catalog.query';
import { GetInternalAiContextQuery } from '../../queries/get-internal-ai-context/get-internal-ai-context.query';
import { SendTeacherVoiceTurnCommand } from './send-teacher-voice-turn.command';
import { UserGateway } from '../../../../user/presentation/gateways/user.gateway';

export interface SendTeacherVoiceTurnResult {
  conversation: AiConversationSummaryDto;
  userMessage: AiMessageDto;
  assistantMessage: AiMessageDto;
  voiceTurn: VoiceTurnRemoteResponse;
}

@CommandHandler(SendTeacherVoiceTurnCommand)
export class SendTeacherVoiceTurnHandler
  implements
    ICommandHandler<SendTeacherVoiceTurnCommand, SendTeacherVoiceTurnResult>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
    private readonly auditLogRepository: IAiAuditLogRepository,
    private readonly billingQueryPort: IBillingQueryPort,
    private readonly authService: AiServiceAuthService,
    private readonly aiClient: EduviaAiClientService,
    @Optional()
    private readonly queryBus?: QueryBus,
    @Optional()
    private readonly userGateway?: UserGateway,
  ) {}

  public async execute(
    command: SendTeacherVoiceTurnCommand,
  ): Promise<SendTeacherVoiceTurnResult> {
    const [billingStatus, conversation] = await Promise.all([
      this.billingQueryPort.getOrgBillingStatus(command.orgId),
      this.conversationRepository.findById(command.conversationId),
    ]);

    if (
      !billingStatus ||
      billingStatus.isSuspended ||
      !billingStatus.canAccessAiFeatures
    ) {
      throw new ForbiddenException(
        'AI features require an active subscription plan or purchased AI tokens for this organization.',
      );
    }
    if (
      typeof billingStatus.aiTokensRemaining === 'number' &&
      billingStatus.aiTokensRemaining <= 0
    ) {
      throw new ForbiddenException(
        'Organization AI token limit exhausted. Purchase additional AI tokens or upgrade your subscription plan.',
      );
    }

    if (!conversation) {
      throw new AiConversationNotFoundError(command.conversationId);
    }
    if (!conversation.isOwnedBy(command.orgId, command.teacherId)) {
      throw new ForbiddenException(
        'You do not have access to this AI conversation.',
      );
    }

    const correlationId = command.correlationId || uuidv4();
    const [preloadedContext, toolsCatalog] = this.queryBus
      ? await Promise.all([
          this.queryBus
            .execute(
              new GetInternalAiContextQuery(
                command.orgId,
                command.teacherId,
                conversation.id.unpack(),
                command.permissionsSnapshot,
                billingStatus.planTier,
                true,
              ),
            )
            .catch(() => null),
          this.queryBus
            .execute(new GetAiToolsCatalogQuery(command.permissionsSnapshot))
            .catch(() => null),
        ])
      : [null, null];

    const teacherContextToken = this.authService.mintTeacherContextToken({
      teacherId: command.teacherId,
      orgId: command.orgId,
      conversationId: conversation.id.unpack(),
      sessionId: command.sessionId ?? null,
      correlationId,
      permissionsSnapshot: command.permissionsSnapshot,
      billingTier: billingStatus.planTier,
    });

    try {
      const voiceTurn = await this.aiClient.runVoiceTurn({
        conversationId: conversation.id.unpack(),
        audioBase64: command.audioBase64,
        audioMimeType: command.audioMimeType,
        filename: command.filename,
        synthesizeAudio: command.synthesizeAudio,
        voiceName: command.voiceName,
        correlationId,
        teacherContextToken,
        maxAllowedTier: billingStatus.maxAiModelTier,
        preloadedContext,
        permittedTools: toolsCatalog?.tools ?? null,
        metadata: command.metadata,
      });

      const userMessage = conversation.appendMessage({
        role: AiMessageRole.TEACHER,
        content: voiceTurn.transcript,
        inputMode: AiInputMode.VOICE,
        metadata: {
          ...command.metadata,
          sttProvider: voiceTurn.sttProvider,
        },
      });
      const assistantMessage = conversation.appendMessage({
        role: AiMessageRole.ASSISTANT,
        content: voiceTurn.assistantMessage,
        inputMode: AiInputMode.VOICE,
        metadata: {
          citations: voiceTurn.citations,
          proposalsCreated: voiceTurn.proposalsCreated,
          toolExecutionsSummary: voiceTurn.toolExecutionsSummary,
          usage: voiceTurn.usage,
          provider: voiceTurn.provider,
          model: voiceTurn.model,
          finishReason: voiceTurn.finishReason,
          outOfScope: voiceTurn.outOfScope,
          ttsProvider: voiceTurn.ttsProvider,
          correlationId: voiceTurn.correlationId,
        },
      });

      if (voiceTurn.summaryUpdate) {
        conversation.updateSummary(voiceTurn.summaryUpdate);
      }

      const [, , consumedQuota] = await Promise.all([
        this.conversationRepository.saveWithNewMessages(conversation, [
          userMessage,
          assistantMessage,
        ]),
        this.auditLogRepository.save(
          AiAuditLog.record({
            orgId: command.orgId,
            teacherId: command.teacherId,
            conversationId: conversation.id.unpack(),
            correlationId: voiceTurn.correlationId,
            eventType: voiceTurn.outOfScope
              ? AiAuditEventType.TURN_REFUSED
              : AiAuditEventType.TURN_COMPLETED,
            provider: voiceTurn.provider,
            model: voiceTurn.model,
            tokensUsed: voiceTurn.usage.totalTokens,
            outcome: voiceTurn.outOfScope
              ? AiAuditOutcome.DENIED
              : AiAuditOutcome.SUCCESS,
            metadata: {
              inputMode: 'voice',
              sttProvider: voiceTurn.sttProvider,
              ttsProvider: voiceTurn.ttsProvider,
              proposalsCount: voiceTurn.proposalsCreated.length,
            },
          }),
        ),
        voiceTurn.usage.totalTokens > 0 && this.billingQueryPort.consumeAiTokens
          ? this.billingQueryPort.consumeAiTokens(
              command.orgId,
              voiceTurn.usage.totalTokens,
              voiceTurn.correlationId,
              {
                conversationId: conversation.id.unpack(),
                provider: voiceTurn.provider,
                model: voiceTurn.model,
                inputMode: 'voice',
              },
            )
          : Promise.resolve(null),
      ]);

      if (consumedQuota) {
        this.userGateway?.aiTokenUsageUpdated(command.orgId, {
          orgId: command.orgId,
          monthlyLimit: consumedQuota.monthlyTokenLimit,
          monthlyUsed: consumedQuota.monthlyTokensUsed,
          purchasedBalance: consumedQuota.purchasedTokensBalance,
          tokensRemaining: consumedQuota.tokensRemaining,
        });
      }

      return {
        conversation: mapAiConversationSummaryToDto(conversation),
        userMessage: mapAiMessageToDto(userMessage),
        assistantMessage: mapAiMessageToDto(assistantMessage),
        voiceTurn,
      };
    } catch (error) {
      await this.auditLogRepository.save(
        AiAuditLog.record({
          orgId: command.orgId,
          teacherId: command.teacherId,
          conversationId: conversation.id.unpack(),
          correlationId,
          eventType: AiAuditEventType.TURN_FAILED,
          outcome: AiAuditOutcome.FAILED,
          metadata: {
            inputMode: 'voice',
            error: (error as Error).message,
          },
        }),
      );
      throw error;
    }
  }
}
