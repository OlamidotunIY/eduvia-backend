export interface AssignCoverTeacherPayload {
  lessonId: string;
  orgId: string;
  coverTeacherId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class AssignCoverTeacherCommand {
  constructor(public readonly payload: AssignCoverTeacherPayload) {}
}
