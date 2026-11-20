import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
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
import { SendTeacherAiTurnCommand } from './send-teacher-ai-turn.command';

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
  ) {}

  public async execute(
    command: SendTeacherAiTurnCommand,
  ): Promise<SendTeacherAiTurnResult> {
    const billingStatus = await this.billingQueryPort.getOrgBillingStatus(
      command.orgId,
    );
    if (
      !billingStatus ||
      billingStatus.isSuspended ||
      !billingStatus.canAccessAiFeatures
    ) {
      throw new ForbiddenException(
        'AI features require an active paid subscription for this organization.',
      );
    }

    const conversation = await this.conversationRepository.findById(
      command.conversationId,
    );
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
        correlationId,
        teacherContextToken,
        modelOverride: command.modelOverride,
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

      await this.conversationRepository.saveWithNewMessages(conversation, [
        assistantMessage,
      ]);

      await this.auditLogRepository.save(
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
      );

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
