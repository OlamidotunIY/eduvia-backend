import { ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { IBillingQueryPort } from '@modules/shared';
import { v4 as uuidv4 } from 'uuid';
import {
  AiAuditEventType,
  AiAuditLog,
  AiAuditOutcome,
  AiConversationNotFoundError,
  AiMessageRole,
  IAiAuditLogRepository,
  IAiConversationRepository,
} from '../../../domain';
import {
  AgentTurnRemoteResponse,
  AiServiceAuthService,
  EduviaAiClientService,
} from '../../../infrastructure/services';
import {
  AiConversationSummaryDto,
  AiMessageDto,
  mapAiConversationSummaryToDto,
  mapAiMessageToDto,
} from '../../queries/dto';
import { GetAiToolsCatalogQuery } from '../../queries/get-ai-tools-catalog/get-ai-tools-catalog.query';
import { GetInternalAiContextQuery } from '../../queries/get-internal-ai-context/get-internal-ai-context.query';
import { SendTeacherAiTurnCommand } from './send-teacher-ai-turn.command';
import { UserGateway } from '../../../../user/presentation/gateways/user.gateway';

export interface SendTeacherAiTurnResult {
  conversation: AiConversationSummaryDto;
  userMessage: AiMessageDto;
  assistantMessage: AiMessageDto;
  turn: AgentTurnRemoteResponse;
}

@CommandHandler(SendTeacherAiTurnCommand)
export class SendTeacherAiTurnHandler
  implements ICommandHandler<SendTeacherAiTurnCommand, SendTeacherAiTurnResult>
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
    command: SendTeacherAiTurnCommand,
  ): Promise<SendTeacherAiTurnResult> {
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

    const isFreeTierWithoutPaidTopup =
      billingStatus.planTier === 'free' &&
      (billingStatus.purchasedAiTokensBalance ?? 0) <= 0;
    const surface = command.metadata?.uiContext?.surface;
    if (isFreeTierWithoutPaidTopup && surface === 'global_drawer') {
      throw new ForbiddenException(
        'AI orchestration tools require a paid subscription plan. Upgrade your plan or use the Command Center for basic AI questions.',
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
    const userMessage = conversation.appendMessage({
      role: AiMessageRole.TEACHER,
      content: command.message,
      inputMode: command.inputMode,
      metadata: command.metadata ?? null,
    });
    await this.conversationRepository.saveWithNewMessages(conversation, [
      userMessage,
    ]);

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
      const turn = await this.aiClient.runTurn({
        conversationId: conversation.id.unpack(),
        message: command.message,
        inputMode: command.inputMode,
        effort: command.effort,
        correlationId,
        teacherContextToken,
        maxAllowedTier: isFreeTierWithoutPaidTopup
          ? 'low'
          : billingStatus.maxAiModelTier,
        preloadedContext,
        permittedTools: isFreeTierWithoutPaidTopup
          ? []
          : (toolsCatalog?.tools ?? null),
        contexts: command.contexts,
        attachments: command.attachments,
        metadata: command.metadata,
      });

      const assistantMessage = conversation.appendMessage({
        role: AiMessageRole.ASSISTANT,
        content: turn.assistantMessage,
        inputMode: command.inputMode,
        metadata: {
          citations: turn.citations,
          proposalsCreated: turn.proposalsCreated,
          toolExecutionsSummary: turn.toolExecutionsSummary,
          usage: turn.usage,
          provider: turn.provider,
          model: turn.model,
          finishReason: turn.finishReason,
          outOfScope: turn.outOfScope,
          correlationId: turn.correlationId,
        },
      });

      if (turn.summaryUpdate) {
        conversation.updateSummary(turn.summaryUpdate);
      }

      const [, , consumedQuota] = await Promise.all([
        this.conversationRepository.saveWithNewMessages(conversation, [
          assistantMessage,
        ]),
        this.auditLogRepository.save(
          AiAuditLog.record({
            orgId: command.orgId,
            teacherId: command.teacherId,
            conversationId: conversation.id.unpack(),
            correlationId: turn.correlationId,
            eventType: turn.outOfScope
              ? AiAuditEventType.TURN_REFUSED
              : AiAuditEventType.TURN_COMPLETED,
            provider: turn.provider,
            model: turn.model,
            tokensUsed: turn.usage.totalTokens,
            outcome: turn.outOfScope
              ? AiAuditOutcome.DENIED
              : AiAuditOutcome.SUCCESS,
            metadata: {
              finishReason: turn.finishReason,
              toolCount: turn.toolExecutionsSummary.length,
              latencyMs: turn.usage.latencyMs,
            },
          }),
        ),
        turn.usage.totalTokens > 0 && this.billingQueryPort.consumeAiTokens
          ? this.billingQueryPort.consumeAiTokens(
              command.orgId,
              turn.usage.totalTokens,
              turn.correlationId,
              {
                conversationId: conversation.id.unpack(),
                provider: turn.provider,
                model: turn.model,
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
        turn,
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
            error: (error as Error).message,
          },
        }),
      );
      throw error;
    }
  }
}
