export class TeacherApplicationApprovedEvent {
  static readonly eventName = 'TeacherApplicationApprovedEvent';

  constructor(
    public readonly payload: {
      applicationId: string;
      orgId: string;
      applicantUserId: string;
      role?: any;
      roleId?: string;
      approvedSubjects?: string[];
      [key: string]: any;
    },
    public readonly correlationId?: string,
  ) {}
}
