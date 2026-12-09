export interface PauseClassroomPayload {
  classroomId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class PauseClassroomCommand {
  constructor(public readonly payload: PauseClassroomPayload) {}
}
