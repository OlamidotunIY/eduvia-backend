export class AnnouncementCreatedEvent {
  static readonly eventName = 'AnnouncementCreatedEvent';

  constructor(
    public readonly payload: {
      announcementId: string;
      title: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
