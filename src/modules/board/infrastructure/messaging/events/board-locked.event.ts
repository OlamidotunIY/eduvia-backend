export class BoardLockedEvent {
  static readonly eventName = 'BoardLockedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
