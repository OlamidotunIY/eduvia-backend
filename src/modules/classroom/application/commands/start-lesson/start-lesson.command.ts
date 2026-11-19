export interface StartLessonPayload {
  lessonId: string;
  orgId: string;
  correlationId?: string;
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export class StartLessonCommand {
  constructor(public readonly payload: StartLessonPayload) {}
}
