import { ForbiddenException, Optional } from '@nestjs/common';
import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import {
  ILearningBoardRepository,
  LearningBoardNotFoundError,
  normalizeStructuredCanvasState,
  upsertWhiteboardObject,
} from '../../../domain';
import { BoardGateway } from '../../../presentation/gateways/board.gateway';
import { UpsertBoardObjectCommand } from './upsert-board-object.command';
import { UpsertBoardObjectResult } from './upsert-board-object.result';

@CommandHandler(UpsertBoardObjectCommand)
export class UpsertBoardObjectHandler
  implements ICommandHandler<UpsertBoardObjectCommand, UpsertBoardObjectResult>
{
  constructor(
    private readonly boardRepository: ILearningBoardRepository,
    @Optional()
    private readonly boardGateway?: BoardGateway,
  ) {}

  public async execute(
    command: UpsertBoardObjectCommand,
  ): Promise<UpsertBoardObjectResult> {
    const board = await this.boardRepository.findById(command.boardId);
    if (!board) {
      throw new LearningBoardNotFoundError({ boardId: command.boardId });
    }
    if (board.orgId !== command.orgId) {
      throw new ForbiddenException(
        'Board does not belong to the active organization.',
      );
    }

    const currentState = normalizeStructuredCanvasState(board.canvasState);
    const nextState = upsertWhiteboardObject(currentState, command.boardObject);
    board.updateCanvasState(nextState as unknown as Record<string, any>);
    await this.boardRepository.save(board);

    this.boardGateway?.broadcastObjectUpserted(
      board.id.unpack(),
      command.boardObject,
    );

    return {
      boardId: board.id.unpack(),
      object: command.boardObject,
      canvasState: nextState,
    };
  }
}
