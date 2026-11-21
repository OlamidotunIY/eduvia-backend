export class SyncProgressEventCommand {
  constructor(
    public readonly payload: {
      type: 'lesson-completed' | 'mastery-updated' | 'ai-job-completed';
      data: any;
      correlationId?: string;
    },
  ) {}
}
