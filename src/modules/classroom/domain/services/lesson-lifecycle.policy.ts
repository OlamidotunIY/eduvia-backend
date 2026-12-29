/**
 * Purpose: Pure domain policy governing time-window and attendance transitions for lessons.
 * Responsibilities: Decides whether a lesson can start manually, transition to LIVE, or finalize post-window.
 * Non-responsibilities: Performs no database I/O, scheduling, or side-effect emission.
 * Collaborators: Lesson aggregate, StartLessonHandler, ReconcileLessonLifecycleHandler.
 */
import { LessonStatus } from '../value-objects/lesson-status.vo';

export const DEFAULT_EARLY_START_GRACE_MINS = 15;

export interface LessonWindowInput {
  scheduledAt: Date;
  durationMins: number;
  now: Date;
  earlyStartGraceMins?: number;
}

export interface LifecycleEvaluationInput extends LessonWindowInput {
  status: LessonStatus;
  classroomIsActive: boolean;
  activeEnrollmentCount: number;
  teacherJoinedAt: Date | null;
  studentJoinedAt: Date | null;
}

export type LifecycleDecision =
  | { action: 'none' }
  | { action: 'go_live'; startedAt: Date }
  | { action: 'complete'; startedAt: Date; completedAt: Date }
  | { action: 'student_no_show'; noShowAt: Date }
  | { action: 'teacher_no_show'; noShowAt: Date }
  | { action: 'not_held'; reason: 'NO_ENROLLED_STUDENTS' | 'BOTH_ABSENT' };

export function getLessonEndDate(scheduledAt: Date, durationMins: number): Date {
  const safeDuration = durationMins > 0 ? durationMins : 60;
  return new Date(scheduledAt.getTime() + safeDuration * 60_000);
}

/**
 * Returns true if `now` is within `[scheduledAt - grace, scheduledEnd)`.
 */
export function isWithinLiveWindow(input: LessonWindowInput): boolean {
  const graceMs = (input.earlyStartGraceMins ?? DEFAULT_EARLY_START_GRACE_MINS) * 60_000;
  const startMs = input.scheduledAt.getTime() - graceMs;
  const endMs = getLessonEndDate(input.scheduledAt, input.durationMins).getTime();
  const nowMs = input.now.getTime();
  return nowMs >= startMs && nowMs < endMs;
}

/**
 * Manual start is allowed only once the lesson enters its early-start grace window.
 */
export function canManuallyStartLesson(input: LessonWindowInput): boolean {
  const graceMs = (input.earlyStartGraceMins ?? DEFAULT_EARLY_START_GRACE_MINS) * 60_000;
  const earliestStartMs = input.scheduledAt.getTime() - graceMs;
  return input.now.getTime() >= earliestStartMs;
}

/**
 * Evaluates automatic time-driven lifecycle transitions without mutating state.
 * Joining before `scheduledAt` never flips a lesson to LIVE; inside `[scheduledAt, end)`
 * the lesson goes LIVE only when the teacher has joined and >= 1 student is enrolled.
 */
export function evaluateLessonLifecycle(input: LifecycleEvaluationInput): LifecycleDecision {
  if (input.status !== LessonStatus.SCHEDULED && input.status !== LessonStatus.LIVE) {
    return { action: 'none' };
  }

  const endDate = getLessonEndDate(input.scheduledAt, input.durationMins);
  const nowMs = input.now.getTime();
  const scheduledMs = input.scheduledAt.getTime();

  // Before the scheduled start time: never automatically go live or finalize.
  if (nowMs < scheduledMs) {
    return { action: 'none' };
  }

  // Inside the active scheduled window: go LIVE only if active, enrolled, and teacher joined.
  if (nowMs < endDate.getTime()) {
    if (
      input.status === LessonStatus.SCHEDULED &&
      input.classroomIsActive &&
      input.activeEnrollmentCount > 0 &&
      input.teacherJoinedAt !== null
    ) {
      return {
        action: 'go_live',
        startedAt: input.teacherJoinedAt,
      };
    }
    return { action: 'none' };
  }

  // Past the scheduled end window: finalize based on enrollment and real attendance.
  if (input.activeEnrollmentCount === 0) {
    return { action: 'not_held', reason: 'NO_ENROLLED_STUDENTS' };
  }

  const teacherJoined = input.teacherJoinedAt !== null;
  const studentJoined = input.studentJoinedAt !== null;

  if (teacherJoined && studentJoined) {
    return {
      action: 'complete',
      startedAt: input.teacherJoinedAt ?? input.scheduledAt,
      completedAt: endDate,
    };
  }
  if (teacherJoined && !studentJoined) {
    return { action: 'student_no_show', noShowAt: endDate };
  }
  if (!teacherJoined && studentJoined) {
    return { action: 'teacher_no_show', noShowAt: endDate };
  }
  return { action: 'not_held', reason: 'BOTH_ABSENT' };
}
