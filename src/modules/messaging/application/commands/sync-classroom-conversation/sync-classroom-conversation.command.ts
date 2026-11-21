export interface SyncClassroomConversationPayload {
  action:
    | 'created'
    | 'student_enrolled'
    | 'student_removed'
    | 'teacher_changed'
    | 'closed'
    | 'deleted';
  classroomId: string;
  orgId?: string;
  teacherId?: string;
  studentId?: string;
  oldTeacherId?: string;
  newTeacherId?: string;
  name?: string;
  correlationId?: string;
}

export class SyncClassroomConversationCommand {
  constructor(public readonly payload: SyncClassroomConversationPayload) {}
}
