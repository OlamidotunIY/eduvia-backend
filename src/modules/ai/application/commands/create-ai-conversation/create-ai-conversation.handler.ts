import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  AiConversation,
  IAiConversationRepository,
} from '../../../domain';
import {
  AiConversationSummaryDto,
  mapAiConversationSummaryToDto,
} from '../../queries/dto';
import { CreateAiConversationCommand } from './create-ai-conversation.command';

@CommandHandler(CreateAiConversationCommand)
export class CreateAiConversationHandler
  implements
    ICommandHandler<CreateAiConversationCommand, AiConversationSummaryDto>
{
  constructor(
    private readonly conversationRepository: IAiConversationRepository,
  ) {}

  public async execute(
    command: CreateAiConversationCommand,
  ): Promise<AiConversationSummaryDto> {
    const conversation = AiConversation.create({
      orgId: command.orgId,
      teacherId: command.teacherId,
      title: command.title ?? null,
    });

    await this.conversationRepository.save(conversation);
    return mapAiConversationSummaryToDto(conversation);
  }
}
