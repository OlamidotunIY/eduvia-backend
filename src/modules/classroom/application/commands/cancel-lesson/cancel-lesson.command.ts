export interface CancelLessonPayload {
  lessonId: string;
  orgId: string;
  reason: string;
  cancelledBy: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class CancelLessonCommand {
  constructor(public readonly payload: CancelLessonPayload) {}
}
