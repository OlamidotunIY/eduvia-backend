export class SyncAssessmentEventCommand {
  constructor(
    public readonly payload: {
      type: 'submission' | 'finalized' | 'lesson-completed';
      data: any;
      correlationId?: string;
    },
  ) {}
}
