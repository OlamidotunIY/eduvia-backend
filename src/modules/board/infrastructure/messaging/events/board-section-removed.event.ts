export class BoardSectionRemovedEvent {
  static readonly eventName = 'BoardSectionRemovedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      sectionId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
