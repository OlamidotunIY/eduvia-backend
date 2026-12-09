export interface RescheduleLessonPayload {
  lessonId: string;
  orgId: string;
  scheduledAt: Date;
  durationMins?: number;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class RescheduleLessonCommand {
  constructor(public readonly payload: RescheduleLessonPayload) {}
}
