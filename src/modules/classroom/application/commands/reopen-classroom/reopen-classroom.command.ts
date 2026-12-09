export interface ReopenClassroomPayload {
  classroomId: string;
  orgId: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class ReopenClassroomCommand {
  constructor(public readonly payload: ReopenClassroomPayload) {}
}
