export class BoardSectionAddedEvent {
  static readonly eventName = 'BoardSectionAddedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      section: any;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
