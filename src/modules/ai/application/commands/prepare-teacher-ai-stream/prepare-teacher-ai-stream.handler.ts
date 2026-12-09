import { Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler, QueryBus } from '@nestjs/cqrs';
import { type AiModelTierLevel, IBillingQueryPort } from '@modules/shared';
import { v4 as uuidv4 } from 'uuid';
import { ForbiddenException } from '@nestjs/common';
import {
  AiConversationNotFoundError,
  AiMessageRole,
  IAiConversationRepository,
} from '../../../domain';
import { AiServiceAuthService } from '../../../infrastructure/services';
import { GetAiToolsCatalogQuery } from '../../queries/get-ai-tools-catalog/get-ai-tools-catalog.query';
import { GetInternalAiContextQuery } from '../../queries/get-internal-ai-context/get-internal-ai-context.query';
import { PrepareTeacherAiStreamCommand } from './prepare-teacher-ai-stream.command';

export interface PreparedTeacherAiStreamResult {
  conversationId: string;
  userMessageId: string;
  correlationId: string;
  teacherContextToken: string;
  maxAllowedTier?: AiModelTierLevel;
  preloadedContext?: Record<string, any> | null;
  permittedTools?: Array<Record<string, any>> | null;
}

@CommandHandler(PrepareTeacherAiStreamCommand)
export class PrepareTeacherAiStreamHandler
  implements
    ICommandHandler<
      PrepareTeacherAiStreamCommand,
      PreparedTeacherAiStreamResult
    >
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
    private readonly billingQueryPort: IBillingQueryPort,
    private readonly authService: AiServiceAuthService,
    @Optional()
    private readonly queryBus?: QueryBus,
  ) {}

  public async execute(
    command: PrepareTeacherAiStreamCommand,
  ): Promise<PreparedTeacherAiStreamResult> {
    const [billingStatus, conversation] = await Promise.all([
      this.billingQueryPort.getOrgBillingStatus(command.orgId),
      this.conversationRepository.findByIdWithMessages(
        command.conversationId,
        10,
      ),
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
    const recentMessages = conversation.messages;
    const trailingMessage =
      recentMessages.length > 0
        ? recentMessages[recentMessages.length - 1]
        : null;
    const matchedRetry = command.retryMessageId
      ? recentMessages.find(
          (m) =>
            m.id.unpack() === command.retryMessageId &&
            m.role === AiMessageRole.TEACHER,
        )
      : null;
    const reusedTrailingPrompt =
      !matchedRetry &&
      trailingMessage &&
      trailingMessage.role === AiMessageRole.TEACHER &&
      trailingMessage.content.trim() === command.message.trim()
        ? trailingMessage
        : null;

    let userMessageId: string;
    if (matchedRetry || reusedTrailingPrompt) {
      userMessageId = (matchedRetry ?? reusedTrailingPrompt)!.id.unpack();
    } else {
      const userMessage = conversation.appendMessage({
        role: AiMessageRole.TEACHER,
        content: command.message,
        inputMode: command.inputMode,
        metadata: command.metadata ?? null,
      });
      await this.conversationRepository.saveWithNewMessages(conversation, [
        userMessage,
      ]);
      userMessageId = userMessage.id.unpack();
    }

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

    return {
      conversationId: conversation.id.unpack(),
      userMessageId,
      correlationId,
      teacherContextToken,
      maxAllowedTier: isFreeTierWithoutPaidTopup
        ? 'low'
        : billingStatus.maxAiModelTier,
      preloadedContext,
      permittedTools: isFreeTierWithoutPaidTopup
        ? []
        : (toolsCatalog?.tools ?? null),
    };
  }
}
