export class SyncOrgEventCommand {
  constructor(
    public readonly payload: {
      type: 'org-created' | 'invitation-accepted' | 'teacher-application-approved';
      data: any;
      correlationId?: string;
    },
  ) {}
}
