export class MasteryUpdatedEvent {
  static readonly eventName = 'MasteryUpdatedEvent';

  constructor(
    public readonly payload: {
      studentId: string;
      orgId: string;
      gradeLevel?: string;
      countryCode?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
