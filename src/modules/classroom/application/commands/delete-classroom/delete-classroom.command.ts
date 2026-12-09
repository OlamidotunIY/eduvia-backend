export interface DeleteClassroomPayload {
  classroomId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class DeleteClassroomCommand {
  constructor(public readonly payload: DeleteClassroomPayload) {}
}
