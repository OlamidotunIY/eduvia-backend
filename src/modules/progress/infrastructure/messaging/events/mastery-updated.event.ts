export class MasteryUpdatedEvent {
  static readonly eventName = 'MasteryUpdatedEvent';

  constructor(
    public readonly payload: {
      studentId: string;
      orgId: string;
      subjectId?: string;
      masteryLevel?: number;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
