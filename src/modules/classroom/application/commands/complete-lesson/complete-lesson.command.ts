export interface CompleteLessonPayload {
  lessonId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class CompleteLessonCommand {
  constructor(public readonly payload: CompleteLessonPayload) {}
}
