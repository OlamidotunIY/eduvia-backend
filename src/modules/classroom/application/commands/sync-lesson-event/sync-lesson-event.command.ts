export interface SyncLessonEventPayload {
  action:
    | 'classroom_created'
    | 'classroom_recurrence_updated'
    | 'lesson_report_submitted'
    | 'meeting_created'
    | 'lesson_started'
    | 'lesson_cancelled';
  classroomId?: string;
  lessonId?: string;
  meetingId?: string;
  videoProvider?: string;
  meetLink?: string;
  correlationId?: string;
}

export class SyncLessonEventCommand {
  constructor(public readonly payload: SyncLessonEventPayload) {}
}
