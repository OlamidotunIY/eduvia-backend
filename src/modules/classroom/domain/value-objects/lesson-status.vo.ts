/**
 * Purpose: Canonical lifecycle states for the Lesson aggregate.
 * Responsibilities: Enumerates persisted LessonStatus values aligned with Prisma schema.
 * Non-responsibilities: Does not enforce transition rules (see LessonLifecyclePolicy).
 * Collaborators: Lesson aggregate, LessonMapper, classroom command handlers.
 */
export enum LessonStatus {
  PENDING = 'PENDING',
  SCHEDULED = 'SCHEDULED',
  LIVE = 'LIVE',
  COMPLETED = 'COMPLETED',
  MARKING = 'MARKING',
  REPORTED = 'REPORTED',
  ARCHIVED = 'ARCHIVED',
  CANCELLED = 'CANCELLED',
  STUDENT_NO_SHOW = 'STUDENT_NO_SHOW',
  TEACHER_NO_SHOW = 'TEACHER_NO_SHOW',
  NOT_HELD = 'NOT_HELD',
}
