import { ICommand } from '@nestjs/cqrs';

export class MarkMessagesStatusCommand implements ICommand {
  constructor(
    public readonly conversationId: string,
    public readonly viewerId: string,
    public readonly status: 'delivered' | 'read',
  ) {}
}
