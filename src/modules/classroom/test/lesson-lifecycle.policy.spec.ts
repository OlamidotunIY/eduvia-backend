/**
 * Purpose: Unit tests verifying pure LessonLifecyclePolicy time-window and attendance rules.
 * Responsibilities: Ensures future lessons cannot start early, early joins never flip status to LIVE, and post-window finalization handles all attendance combinations.
 * Non-responsibilities: Does not test Prisma repositories or cron wiring.
 * Collaborators: lesson-lifecycle.policy.ts, LessonStatus.
 */
import {
  canManuallyStartLesson,
  evaluateLessonLifecycle,
  isWithinLiveWindow,
} from '../domain/services/lesson-lifecycle.policy';
import { LessonStatus } from '../domain/value-objects/lesson-status.vo';

describe('LessonLifecyclePolicy', () => {
  const scheduledAt = new Date('2026-12-30T15:00:00.000Z');
  const durationMins = 60;

  it('blocks manual start more than grace window before scheduledAt', () => {
    const twoDaysEarly = new Date('2026-12-28T15:00:00.000Z');
    const oneHourEarly = new Date('2026-12-30T14:00:00.000Z');
    const tenMinsEarly = new Date('2026-12-30T14:50:00.000Z');

    expect(
      canManuallyStartLesson({ scheduledAt, durationMins, now: twoDaysEarly }),
    ).toBe(false);
    expect(
      canManuallyStartLesson({ scheduledAt, durationMins, now: oneHourEarly }),
    ).toBe(false);
    expect(
      canManuallyStartLesson({ scheduledAt, durationMins, now: tenMinsEarly }),
    ).toBe(true);
  });

  it('never reports future lessons as within the live window', () => {
    expect(
      isWithinLiveWindow({
        scheduledAt,
        durationMins,
        now: new Date('2026-12-29T18:00:00.000Z'),
      }),
    ).toBe(false);
    expect(
      isWithinLiveWindow({
        scheduledAt,
        durationMins,
        now: new Date('2026-12-30T15:10:00.000Z'),
      }),
    ).toBe(true);
    expect(
      isWithinLiveWindow({
        scheduledAt,
        durationMins,
        now: new Date('2026-12-30T16:05:00.000Z'),
      }),
    ).toBe(false);
  });

  it('does NOT flip SCHEDULED -> LIVE before scheduledAt or without teacherJoinedAt', () => {
    const teacherEarly = new Date('2026-12-29T15:00:00.000Z');

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: new Date('2026-12-29T18:00:00.000Z'),
        classroomIsActive: true,
        activeEnrollmentCount: 2,
        teacherJoinedAt: teacherEarly,
        studentJoinedAt: null,
      }),
    ).toEqual({ action: 'none' });

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: new Date('2026-12-30T15:05:00.000Z'),
        classroomIsActive: true,
        activeEnrollmentCount: 2,
        teacherJoinedAt: null,
        studentJoinedAt: new Date('2026-12-30T15:01:00.000Z'),
      }),
    ).toEqual({ action: 'none' });
  });

  it('transitions SCHEDULED -> LIVE inside window when classroom active, enrolled, and teacher joined', () => {
    const teacherJoinedAt = new Date('2026-12-30T15:02:00.000Z');
    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: new Date('2026-12-30T15:05:00.000Z'),
        classroomIsActive: true,
        activeEnrollmentCount: 1,
        teacherJoinedAt,
        studentJoinedAt: null,
      }),
    ).toEqual({ action: 'go_live', startedAt: teacherJoinedAt });
  });

  it('finalizes post-window accurately for all attendance combinations', () => {
    const afterEnd = new Date('2026-12-30T16:10:00.000Z');
    const endDate = new Date('2026-12-30T16:00:00.000Z');
    const tJoin = new Date('2026-12-30T15:00:00.000Z');
    const sJoin = new Date('2026-12-30T15:03:00.000Z');

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: afterEnd,
        classroomIsActive: true,
        activeEnrollmentCount: 0,
        teacherJoinedAt: null,
        studentJoinedAt: null,
      }),
    ).toEqual({ action: 'not_held', reason: 'NO_ENROLLED_STUDENTS' });

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.LIVE,
        scheduledAt,
        durationMins,
        now: afterEnd,
        classroomIsActive: true,
        activeEnrollmentCount: 1,
        teacherJoinedAt: tJoin,
        studentJoinedAt: sJoin,
      }),
    ).toEqual({ action: 'complete', startedAt: tJoin, completedAt: endDate });

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.LIVE,
        scheduledAt,
        durationMins,
        now: afterEnd,
        classroomIsActive: true,
        activeEnrollmentCount: 1,
        teacherJoinedAt: tJoin,
        studentJoinedAt: null,
      }),
    ).toEqual({ action: 'student_no_show', noShowAt: endDate });

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: afterEnd,
        classroomIsActive: true,
        activeEnrollmentCount: 1,
        teacherJoinedAt: null,
        studentJoinedAt: sJoin,
      }),
    ).toEqual({ action: 'teacher_no_show', noShowAt: endDate });

    expect(
      evaluateLessonLifecycle({
        status: LessonStatus.SCHEDULED,
        scheduledAt,
        durationMins,
        now: afterEnd,
        classroomIsActive: true,
        activeEnrollmentCount: 1,
        teacherJoinedAt: null,
        studentJoinedAt: null,
      }),
    ).toEqual({ action: 'not_held', reason: 'BOTH_ABSENT' });
  });
});
