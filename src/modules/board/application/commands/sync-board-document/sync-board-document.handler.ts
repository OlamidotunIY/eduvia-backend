import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger } from '@nestjs/common';
import { SyncBoardDocumentCommand } from './sync-board-document.command';
import { BoardDocumentService } from '../../../infrastructure/sharedb';

@CommandHandler(SyncBoardDocumentCommand)
export class SyncBoardDocumentHandler
  implements ICommandHandler<SyncBoardDocumentCommand, void>
{
  private readonly logger = new Logger(SyncBoardDocumentHandler.name);

  constructor(private readonly boardDocumentService: BoardDocumentService) {}

  async execute(command: SyncBoardDocumentCommand): Promise<void> {
    const { payload } = command;
    try {
      switch (payload.action) {
        case 'create-doc':
          await this.boardDocumentService.createBoardDocument(payload.boardId, {
            boardId: payload.boardId,
            lessonId: payload.lessonId ?? '',
            mode: (payload.mode as any) ?? 'DRAWING',
            isLocked: false,
          });
          break;
        case 'switch-mode':
          if (payload.mode) {
            await this.boardDocumentService.switchMode(payload.boardId, payload.mode);
          }
          break;
        case 'set-locked':
          if (typeof payload.isLocked === 'boolean') {
            await this.boardDocumentService.setLocked(payload.boardId, payload.isLocked);
          }
          break;
      }
    } catch (error) {
      this.logger.error(
        `Failed to sync board document for board ${payload.boardId} with action ${payload.action}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
