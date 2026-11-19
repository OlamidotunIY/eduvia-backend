export interface SubmitLessonReportPayload {
  reportId: string;
  correlationId?: string;
  orgId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class SubmitLessonReportCommand {
  constructor(public readonly payload: SubmitLessonReportPayload) {}
}
