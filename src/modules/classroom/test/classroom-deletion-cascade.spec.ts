import { CloseClassroomCommand } from '../application/commands/close-classroom/close-classroom.command';
import { CloseClassroomHandler } from '../application/commands/close-classroom/close-classroom.handler';
import { DeleteClassroomCommand } from '../application/commands/delete-classroom/delete-classroom.command';
import { DeleteClassroomHandler } from '../application/commands/delete-classroom/delete-classroom.handler';
import {
  ClassroomInvariantError,
  ClassroomStatus,
  LessonStatus,
} from '../domain';
import { DeleteBoardsByLessonIdsCommand } from '../../board/application/commands/delete-boards-by-lesson-ids/delete-boards-by-lesson-ids.command';
import { DeleteBoardsByLessonIdsHandler } from '../../board/application/commands/delete-boards-by-lesson-ids/delete-boards-by-lesson-ids.handler';
import { SyncAssessmentEventCommand } from '../../assessment/application/commands/sync-assessment-event/sync-assessment-event.command';
import { SyncAssessmentEventHandler } from '../../assessment/application/commands/sync-assessment-event/sync-assessment-event.handler';
import { SyncProgressEventCommand } from '../../progress/application/commands/sync-progress-event/sync-progress-event.command';
import { SyncProgressEventHandler } from '../../progress/application/commands/sync-progress-event/sync-progress-event.handler';

describe('Classroom deletion cascade', () => {
  it('captures lessonIds before deleting a closed classroom aggregate', async () => {
    const classroom: any = {
      orgId: 'org-1',
      primaryTeacherId: 'teacher-1',
      status: ClassroomStatus.CLOSED,
      delete: jest.fn(),
    };
    const classroomRepo: any = {
      findById: jest.fn().mockResolvedValue(classroom),
      deleteAggregate: jest.fn().mockResolvedValue(undefined),
    };
    const lessonRepo: any = {
      findByClassroomId: jest
        .fn()
        .mockResolvedValue([{ getId: () => 'lesson-1' }, { getId: () => 'lesson-2' }]),
    };

    const handler = new DeleteClassroomHandler(classroomRepo, lessonRepo);
    await handler.execute(
      new DeleteClassroomCommand({
        classroomId: 'class-1',
        orgId: 'org-1',
        correlationId: 'corr-1',
      }),
    );

    expect(classroom.delete).toHaveBeenCalledWith('corr-1', ['lesson-1', 'lesson-2']);
    expect(classroomRepo.deleteAggregate).toHaveBeenCalledWith(classroom);
  });

  it('rejects deleting a classroom that has not been closed first', async () => {
    const classroom: any = {
      orgId: 'org-1',
      primaryTeacherId: 'teacher-1',
      status: ClassroomStatus.ACTIVE,
      delete: jest.fn(),
    };
    const classroomRepo: any = {
      findById: jest.fn().mockResolvedValue(classroom),
      deleteAggregate: jest.fn(),
    };

    const handler = new DeleteClassroomHandler(classroomRepo);
    await expect(
      handler.execute(
        new DeleteClassroomCommand({
          classroomId: 'class-1',
          orgId: 'org-1',
        }),
      ),
    ).rejects.toThrow(ClassroomInvariantError);
    expect(classroomRepo.deleteAggregate).not.toHaveBeenCalled();
  });

  it('cancels upcoming scheduled lessons while preserving past completed lessons on close', async () => {
    const scheduledLesson: any = {
      status: LessonStatus.SCHEDULED,
      cancel: jest.fn(),
    };
    const completedLesson: any = {
      status: LessonStatus.COMPLETED,
      cancel: jest.fn(),
    };
    const classroom: any = {
      orgId: 'org-1',
      primaryTeacherId: 'teacher-1',
      close: jest.fn(),
    };
    const classroomRepo: any = {
      findById: jest.fn().mockResolvedValue(classroom),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const lessonRepo: any = {
      findByClassroomId: jest
        .fn()
        .mockResolvedValue([scheduledLesson, completedLesson]),
      save: jest.fn().mockResolvedValue(undefined),
    };

    const handler = new CloseClassroomHandler(classroomRepo, lessonRepo);
    await handler.execute(
      new CloseClassroomCommand({
        classroomId: 'class-1',
        orgId: 'org-1',
        actorUserId: 'teacher-1',
        correlationId: 'corr-close',
      }),
    );

    expect(classroom.close).toHaveBeenCalledWith('corr-close');
    expect(scheduledLesson.cancel).toHaveBeenCalledWith(
      'Classroom closed',
      'teacher-1',
      'corr-close',
    );
    expect(completedLesson.cancel).not.toHaveBeenCalled();
    expect(lessonRepo.save).toHaveBeenCalledTimes(1);
    expect(lessonRepo.save).toHaveBeenCalledWith(scheduledLesson);
  });

  it('deletes boards and ShareDB documents for deleted lessonIds', async () => {
    const boardRepo: any = {
      deleteByLessonIds: jest.fn().mockResolvedValue(['board-1', 'board-2']),
    };
    const boardDocService: any = {
      deleteBoardDocument: jest.fn().mockResolvedValue(undefined),
    };

    const handler = new DeleteBoardsByLessonIdsHandler(boardRepo, boardDocService);
    const deleted = await handler.execute(
      new DeleteBoardsByLessonIdsCommand({ lessonIds: ['lesson-1', 'lesson-2'] }),
    );

    expect(deleted).toEqual(['board-1', 'board-2']);
    expect(boardRepo.deleteByLessonIds).toHaveBeenCalledWith(['lesson-1', 'lesson-2']);
    expect(boardDocService.deleteBoardDocument).toHaveBeenCalledWith('board-1');
    expect(boardDocService.deleteBoardDocument).toHaveBeenCalledWith('board-2');
  });

  it('deletes assessments and lesson reports on classroom-deleted sync commands', async () => {
    const assessmentRepo: any = {
      deleteByLessonIds: jest.fn().mockResolvedValue(undefined),
    };
    const assessmentHandler = new SyncAssessmentEventHandler(
      { execute: jest.fn() } as any,
      assessmentRepo,
      {} as any,
    );
    await assessmentHandler.execute(
      new SyncAssessmentEventCommand({
        type: 'classroom-deleted',
        data: { classroomId: 'class-1', lessonIds: ['lesson-1'] },
      }),
    );
    expect(assessmentRepo.deleteByLessonIds).toHaveBeenCalledWith(['lesson-1']);

    const reportRepo: any = {
      deleteByClassroomId: jest.fn().mockResolvedValue(undefined),
    };
    const progressHandler = new SyncProgressEventHandler(
      { execute: jest.fn() } as any,
      reportRepo,
    );
    await progressHandler.execute(
      new SyncProgressEventCommand({
        type: 'classroom-deleted',
        data: { classroomId: 'class-1', lessonIds: ['lesson-1'] },
      }),
    );
    expect(reportRepo.deleteByClassroomId).toHaveBeenCalledWith('class-1', ['lesson-1']);
  });
});
