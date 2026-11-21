export class SyncAiEventCommand {
  constructor(
    public readonly payload: {
      type: string;
      data: any;
      correlationId?: string;
    },
  ) {}
}
