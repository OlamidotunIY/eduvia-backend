import { Query } from '@nestjs/cqrs';
import type { MarketplaceSetupStatusResult } from '../../commands/update-teacher-application-settings/update-teacher-application-settings.command';

export interface TeacherApplicationSettingsResult {
  organizationId: string;
  acceptingTeachers: boolean;
  marketplaceListed: boolean;
  acceptingTeachersFor: string[];
  setupStatus: MarketplaceSetupStatusResult;
}

export class GetTeacherApplicationSettingsQuery extends Query<TeacherApplicationSettingsResult> {
  constructor(
    public readonly orgId: string,
    public readonly callerUserId: string,
  ) {
    super();
  }
}
