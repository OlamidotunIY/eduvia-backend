export interface MarkStudentNoShowPayload {
  lessonId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class MarkStudentNoShowCommand {
  constructor(public readonly payload: MarkStudentNoShowPayload) {}
}
