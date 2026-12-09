export class SyncAssessmentEventCommand {
  constructor(
    public readonly payload: {
      type: 'submission' | 'finalized' | 'lesson-completed' | 'classroom-deleted';
      data: any;
      correlationId?: string;
    },
  ) {}
}
