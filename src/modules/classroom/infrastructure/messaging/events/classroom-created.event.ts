export class ClassroomCreatedEvent {
  static readonly eventName = 'ClassroomCreatedEvent';

  constructor(
    public readonly payload: {
      classroomId: string;
      orgId?: string;
      teacherId?: string;
      name?: string;
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
