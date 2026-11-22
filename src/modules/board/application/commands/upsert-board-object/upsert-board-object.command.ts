import { WhiteboardObject } from '../../../domain';

export class UpsertBoardObjectCommand {
  constructor(
    public readonly boardId: string,
    public readonly orgId: string,
    public readonly boardObject: WhiteboardObject,
  ) {}
}
