import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { MarkMessagesStatusCommand } from './mark-messages-status.command';
import {
  ConversationId,
  ConversationNotFoundError,
  IConversationRepository,
} from '../../../domain';

@CommandHandler(MarkMessagesStatusCommand)
export class MarkMessagesStatusHandler
  implements ICommandHandler<MarkMessagesStatusCommand, string[]>
{
  constructor(private readonly conversationRepository: IConversationRepository) {}

  async execute(command: MarkMessagesStatusCommand): Promise<string[]> {
    const conversation = await this.conversationRepository.findById(
      ConversationId.from(command.conversationId),
    );

    if (!conversation) {
      throw new ConversationNotFoundError(command.conversationId);
    }

    const updatedIds =
      command.status === 'read'
        ? conversation.markMessagesRead(command.viewerId)
        : conversation.markMessagesDelivered(command.viewerId);

    if (updatedIds.length > 0) {
      await this.conversationRepository.save(conversation);
    }

    return updatedIds;
  }
}
