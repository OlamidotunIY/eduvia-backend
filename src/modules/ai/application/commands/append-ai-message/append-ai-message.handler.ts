import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
import {
  AiConversationNotFoundError,
  IAiConversationRepository,
} from '../../../domain';
import { AiMessageDto, mapAiMessageToDto } from '../../queries/dto';
import { AppendAiMessageCommand } from './append-ai-message.command';

@CommandHandler(AppendAiMessageCommand)
export class AppendAiMessageHandler
  implements ICommandHandler<AppendAiMessageCommand, AiMessageDto>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
  ) {}

  public async execute(command: AppendAiMessageCommand): Promise<AiMessageDto> {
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

    const message = conversation.appendMessage({
      role: command.role,
      content: command.content,
      inputMode: command.inputMode,
      metadata: command.metadata ?? null,
    });

    if (command.summaryUpdate !== undefined) {
      conversation.updateSummary(command.summaryUpdate);
    }

    await this.conversationRepository.saveWithNewMessages(conversation, [
      message,
    ]);
    return mapAiMessageToDto(message);
  }
}
