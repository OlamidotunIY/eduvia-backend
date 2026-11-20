import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
import { IBillingQueryPort } from '@modules/shared';
import { v4 as uuidv4 } from 'uuid';
import {
  AiConversationNotFoundError,
  AiMessageRole,
  IAiConversationRepository,
} from '../../../domain';
import { AiServiceAuthService } from '../../../infrastructure/services';
import { PrepareTeacherAiStreamCommand } from './prepare-teacher-ai-stream.command';

export interface PreparedTeacherAiStreamResult {
  conversationId: string;
  correlationId: string;
  teacherContextToken: string;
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
  ) {}

  public async execute(
    command: PrepareTeacherAiStreamCommand,
  ): Promise<PreparedTeacherAiStreamResult> {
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

    return {
      conversationId: conversation.id.unpack(),
      correlationId,
      teacherContextToken,
    };
  }
}
