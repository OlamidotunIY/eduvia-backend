export class ReportAiDraftReadyEvent {
  static readonly eventName = 'ReportAiDraftReadyEvent';

  constructor(
    public readonly payload: {
      lessonId: string;
      teacherId: string;
      orgId?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
