export class DispatchNotificationCommand {
  constructor(
    public readonly payload: {
      type: string;
      data: any;
      correlationId?: string;
    },
  ) {}
}
