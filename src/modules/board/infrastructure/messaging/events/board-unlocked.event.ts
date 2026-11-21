export class BoardUnlockedEvent {
  static readonly eventName = 'BoardUnlockedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
