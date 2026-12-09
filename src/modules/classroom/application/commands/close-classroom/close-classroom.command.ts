export interface CloseClassroomPayload {
  classroomId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class CloseClassroomCommand {
  constructor(public readonly payload: CloseClassroomPayload) {}
}
