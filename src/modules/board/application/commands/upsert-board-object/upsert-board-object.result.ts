import { StructuredCanvasState, WhiteboardObject } from '../../../domain';

export interface UpsertBoardObjectResult {
  boardId: string;
  object: WhiteboardObject;
  canvasState: StructuredCanvasState;
}
