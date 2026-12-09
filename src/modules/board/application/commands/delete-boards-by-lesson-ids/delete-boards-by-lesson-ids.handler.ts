import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Optional } from '@nestjs/common';
import { ILearningBoardRepository } from '../../../domain';
import { BoardDocumentService } from '../../../infrastructure/sharedb';
import { DeleteBoardsByLessonIdsCommand } from './delete-boards-by-lesson-ids.command';

@CommandHandler(DeleteBoardsByLessonIdsCommand)
export class DeleteBoardsByLessonIdsHandler
  implements ICommandHandler<DeleteBoardsByLessonIdsCommand, string[]>
{
  constructor(
    private readonly boardRepository: ILearningBoardRepository,
    @Optional() private readonly boardDocumentService?: BoardDocumentService,
  ) {}

  async execute(command: DeleteBoardsByLessonIdsCommand): Promise<string[]> {
    const lessonIds = command.payload.lessonIds ?? [];
    if (lessonIds.length === 0) return [];

    const deletedBoardIds = await this.boardRepository.deleteByLessonIds(lessonIds);
    if (this.boardDocumentService && deletedBoardIds.length > 0) {
      await Promise.all(
        deletedBoardIds.map((boardId) =>
          this.boardDocumentService!.deleteBoardDocument(boardId),
        ),
      );
    }

    return deletedBoardIds;
  }
}
