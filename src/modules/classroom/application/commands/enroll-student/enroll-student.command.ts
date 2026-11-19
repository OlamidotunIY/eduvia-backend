export interface EnrollStudentPayload {
  classroomId: string;
  studentId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class EnrollStudentCommand {
  constructor(public readonly payload: EnrollStudentPayload) {}
}
