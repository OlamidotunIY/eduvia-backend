import { Command } from '@nestjs/cqrs';

export interface MarketplaceSetupStatusResult {
  hasName: boolean;
  hasDescription: boolean;
  hasCoverImage: boolean;
  activePlansCount: number;
  activeSubjectsCount: number;
  hiringSubjectsCount: number;
  readyForStudentEnrollment: boolean;
  readyForTeacherHiring: boolean;
}

export interface UpdateTeacherApplicationSettingsResult {
  organizationId: string;
  acceptingTeachers: boolean;
  marketplaceListed: boolean;
  acceptingTeachersFor: string[];
  setupStatus: MarketplaceSetupStatusResult;
}

export class UpdateTeacherApplicationSettingsCommand extends Command<UpdateTeacherApplicationSettingsResult> {
  constructor(
    public readonly payload: {
      orgId: string;
      callerUserId: string;
      acceptingTeachers?: boolean;
      marketplaceListed?: boolean;
      acceptingTeachersFor?: string[];
      correlationId: string;
    },
  ) {
    super();
  }
}
