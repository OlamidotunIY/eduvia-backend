export class BoardModeChangedEvent {
  static readonly eventName = 'BoardModeChangedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      mode: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
