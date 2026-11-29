import { ICommand } from '@nestjs/cqrs';

export class ToggleMessageReactionCommand implements ICommand {
  constructor(
    public readonly conversationId: string,
    public readonly messageId: string,
    public readonly userId: string,
    public readonly emoji: string,
  ) {}
}
