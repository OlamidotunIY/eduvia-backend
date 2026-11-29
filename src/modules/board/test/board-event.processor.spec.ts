import { DeleteBoardsByLessonIdsCommand } from '../application/commands';
import { BoardEventProcessor } from '../infrastructure/messaging/listeners/board-event.processor';

describe('BoardEventProcessor', () => {
  it('handles BoardCreatedEvent without logging an unhandled warning', async () => {
    const mockCommandBus: any = { execute: jest.fn() };
    const mockBoardGateway: any = {};
    const processor = new BoardEventProcessor(mockCommandBus, mockBoardGateway);
    const warnSpy = jest.spyOn((processor as any).logger, 'warn');

    await processor.process({
      id: 'job-1',
      name: 'BoardCreatedEvent',
      data: { payload: { boardId: 'board-1', lessonId: 'lesson-1', orgId: 'org-1' } },
    } as any);

    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('dispatches DeleteBoardsByLessonIdsCommand on ClassroomDeletedEvent', async () => {
    const mockCommandBus: any = { execute: jest.fn().mockResolvedValue(['board-1']) };
    const mockBoardGateway: any = {};
    const processor = new BoardEventProcessor(mockCommandBus, mockBoardGateway);

    await processor.process({
      id: 'job-2',
      name: 'ClassroomDeletedEvent',
      data: {
        payload: {
          classroomId: 'class-1',
          orgId: 'org-1',
          lessonIds: ['lesson-1', 'lesson-2'],
        },
      },
    } as any);

    expect(mockCommandBus.execute).toHaveBeenCalledWith(
      new DeleteBoardsByLessonIdsCommand({ lessonIds: ['lesson-1', 'lesson-2'] }),
    );
  });
});
