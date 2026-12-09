export class ExecuteAiJobEvent {
  static readonly eventName = 'ExecuteAiJob';

  constructor(
    public readonly payload: {
      jobId: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
