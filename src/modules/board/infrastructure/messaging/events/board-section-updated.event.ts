export class BoardSectionUpdatedEvent {
  static readonly eventName = 'BoardSectionUpdatedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      section: any;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
