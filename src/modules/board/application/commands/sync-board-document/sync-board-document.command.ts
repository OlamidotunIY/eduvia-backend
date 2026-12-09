export class SyncBoardDocumentCommand {
  constructor(
    public readonly payload: {
      action: 'create-doc' | 'switch-mode' | 'set-locked';
      boardId: string;
      lessonId?: string;
      mode?: string;
      isLocked?: boolean;
    },
  ) {}
}
