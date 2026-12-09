import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ForbiddenException } from '@nestjs/common';
import {
  AiConversationNotFoundError,
  IAiConversationRepository,
} from '../../../domain';
import {
  AiConversationSummaryDto,
  mapAiConversationSummaryToDto,
} from '../../queries/dto';
import { ArchiveAiConversationCommand } from './archive-ai-conversation.command';

@CommandHandler(ArchiveAiConversationCommand)
export class ArchiveAiConversationHandler
  implements
    ICommandHandler<ArchiveAiConversationCommand, AiConversationSummaryDto>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
  ) {}

  public async execute(
    command: ArchiveAiConversationCommand,
  ): Promise<AiConversationSummaryDto> {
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

    conversation.archive();
    await this.conversationRepository.save(conversation);
    return mapAiConversationSummaryToDto(conversation);
  }
}
