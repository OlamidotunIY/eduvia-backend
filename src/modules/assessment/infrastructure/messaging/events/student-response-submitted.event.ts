export class StudentResponseSubmittedEvent {
  static readonly eventName = 'StudentResponseSubmittedEvent';

  constructor(
    public readonly payload: {
      boardId: string;
      studentId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
