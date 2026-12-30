export interface CreateClassroomPayload {
  orgId: string;
  name: string;
  subjectId: string;
  countryCode?: string;
  jurisdictionCode?: string;
  primaryTeacherId?: string;
  lessonDurationMins: number;
  maxStudents?: number;
  recurrenceDaysOfWeek: number[];
  recurrenceStartTime: string;
  recurrenceTimezone: string;
  recurrenceIntervalWeeks?: number;
  recurrenceEffectiveFrom: Date;
  recurrenceEffectiveUntil?: Date | null;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class CreateClassroomCommand {
  constructor(public readonly payload: CreateClassroomPayload) {}
}
