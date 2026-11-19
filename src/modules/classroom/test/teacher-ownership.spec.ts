import { ForbiddenException } from '@nestjs/common';
import { CreateClassroomHandler } from '../application/commands/create-classroom/create-classroom.handler';
import { CreateClassroomCommand } from '../application/commands/create-classroom/create-classroom.command';
import { CompleteLessonHandler } from '../application/commands/complete-lesson/complete-lesson.handler';
import { CompleteLessonCommand } from '../application/commands/complete-lesson/complete-lesson.command';
import { Lesson } from '../domain';

describe('Classroom & Lesson Teacher Ownership Enforcement', () => {
  it('forbids creating a classroom for another primaryTeacherId when enforceTeacherOwnership is enabled', async () => {
    const handler = new CreateClassroomHandler(
      { save: jest.fn() } as any,
      { materializeClassroom: jest.fn() } as any,
      {} as any,
    );

    await expect(
      handler.execute(
        new CreateClassroomCommand({
          orgId: 'org-1',
          name: 'Algebra 101',
          subjectId: 'sub-1',
          primaryTeacherId: 'teacher-other',
          lessonDurationMins: 60,
          recurrenceDaysOfWeek: [1],
          recurrenceStartTime: '10:00',
          recurrenceTimezone: 'UTC',
          recurrenceEffectiveFrom: new Date('2026-01-01T00:00:00Z'),
          actorUserId: 'teacher-1',
          enforceTeacherOwnership: true,
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows lesson completion for assigned teacher and blocks non-owner when enforceTeacherOwnership is true', async () => {
    const lesson = Lesson.create({
      orgId: 'org-1',
      classroomId: 'cls-1',
      teacherId: 'teacher-1',
      scheduledAt: new Date('2026-05-01T10:00:00Z'),
      durationMins: 60,
    });
    lesson.schedule();
    lesson.start();

    const lessonRepo: any = {
      findById: jest.fn().mockResolvedValue(lesson),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const handler = new CompleteLessonHandler(lessonRepo);

    await expect(
      handler.execute(
        new CompleteLessonCommand({
          lessonId: lesson.id.value,
          orgId: 'org-1',
          actorUserId: 'teacher-other',
          enforceTeacherOwnership: true,
        }),
      ),
    ).rejects.toThrow(ForbiddenException);

    const ok = await handler.execute(
      new CompleteLessonCommand({
        lessonId: lesson.id.value,
        orgId: 'org-1',
        actorUserId: 'teacher-1',
        enforceTeacherOwnership: true,
      }),
    );
    expect(ok).toEqual({ success: true });
    expect(lessonRepo.save).toHaveBeenCalledTimes(1);
  });
});
