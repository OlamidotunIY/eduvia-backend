import { ForbiddenException } from '@nestjs/common';
import type { Classroom, Lesson } from '../../domain';

export interface TeacherOwnershipActor {
  actorUserId?: string;
  enforceTeacherOwnership?: boolean;
}

export function assertClassroomTeacherOwnership(
  classroom: Classroom,
  actor: TeacherOwnershipActor,
): void {
  if (!actor.enforceTeacherOwnership) {
    return;
  }
  if (!actor.actorUserId || classroom.primaryTeacherId !== actor.actorUserId) {
    throw new ForbiddenException(
      'You do not have permission to modify another teacher classroom',
    );
  }
}

export function assertLessonTeacherOwnership(
  lesson: Lesson,
  actor: TeacherOwnershipActor,
): void {
  if (!actor.enforceTeacherOwnership) {
    return;
  }
  if (
    !actor.actorUserId ||
    (lesson.teacherId !== actor.actorUserId &&
      lesson.coverTeacherId !== actor.actorUserId)
  ) {
    throw new ForbiddenException(
      'You do not have permission to modify another teacher lesson',
    );
  }
}
