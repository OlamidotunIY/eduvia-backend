export interface MarkTeacherNoShowPayload {
  lessonId: string;
  orgId: string;
  markedBy: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class MarkTeacherNoShowCommand {
  constructor(public readonly payload: MarkTeacherNoShowPayload) {}
}
