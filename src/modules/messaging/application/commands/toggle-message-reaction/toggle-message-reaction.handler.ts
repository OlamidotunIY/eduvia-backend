import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { ToggleMessageReactionCommand } from './toggle-message-reaction.command';
import {
  ConversationId,
  ConversationNotFoundError,
  IConversationRepository,
  type MessageReactionsMap,
} from '../../../domain';

@CommandHandler(ToggleMessageReactionCommand)
export class ToggleMessageReactionHandler
  implements ICommandHandler<ToggleMessageReactionCommand, MessageReactionsMap>
{
  constructor(private readonly conversationRepository: IConversationRepository) {}

  async execute(command: ToggleMessageReactionCommand): Promise<MessageReactionsMap> {
    const conversation = await this.conversationRepository.findById(
      ConversationId.from(command.conversationId),
    );

    if (!conversation) {
      throw new ConversationNotFoundError(command.conversationId);
    }

    const reactions = conversation.toggleMessageReaction(
      command.messageId,
      command.userId,
      command.emoji,
    );

    await this.conversationRepository.save(conversation);
    return reactions;
  }
}
