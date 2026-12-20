import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RemoveBoardQuestionCommand } from './remove-board-question.command';
import { RemoveBoardQuestionResult } from './remove-board-question.result';
import {
  ILearningBoardRepository,
  IBoardQuestionRepository,
  LearningBoardNotFoundError,
  BoardQuestionNotFoundError,
  BoardLockedError,
} from '../../../domain';

@CommandHandler(RemoveBoardQuestionCommand)
export class RemoveBoardQuestionHandler
  implements ICommandHandler<RemoveBoardQuestionCommand, RemoveBoardQuestionResult>
{
  constructor(
    private readonly boardRepository: ILearningBoardRepository,
    private readonly questionRepository: IBoardQuestionRepository,
  ) {}

  async execute(command: RemoveBoardQuestionCommand): Promise<RemoveBoardQuestionResult> {
    const { payload } = command;

    const board = await this.boardRepository.findById(payload.boardId);
    if (!board) {
      throw new LearningBoardNotFoundError({ boardId: payload.boardId });
    }
    if (board.isLocked) {
      throw new BoardLockedError();
    }

    const existing = await this.questionRepository.findById(payload.boardQuestionId);
    if (!existing || existing.boardId !== payload.boardId) {
      throw new BoardQuestionNotFoundError({
        boardQuestionId: payload.boardQuestionId,
        boardId: payload.boardId,
      });
    }

    await this.questionRepository.delete(payload.boardQuestionId);
    await this.boardRepository.save(board);

    return {
      id: payload.boardQuestionId,
      boardId: board.id.unpack(),
    };
  }
}
