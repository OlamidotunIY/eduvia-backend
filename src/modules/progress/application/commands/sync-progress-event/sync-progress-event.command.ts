export class SyncProgressEventCommand {
  constructor(
    public readonly payload: {
      type: 'lesson-completed' | 'mastery-updated' | 'ai-job-completed' | 'classroom-deleted';
      data: any;
      correlationId?: string;
    },
  ) {}
}
