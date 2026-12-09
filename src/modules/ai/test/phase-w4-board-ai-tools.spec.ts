import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  IClassroomQueryPort,
  IOrganizationQueryPort,
} from '@modules/shared';
import { OrganizationPermission } from '../../org/domain';
import { UpsertBoardObjectCommand } from '../../board/application/commands/upsert-board-object/upsert-board-object.command';
import { AiActionExecutorService } from '../application/services/ai-action-executor.service';

describe('Phase W4 — AI-to-Board Math & Graph Tool Wiring', () => {
  it('dispatches UpsertBoardObjectCommand for upsert_board_math_object and upsert_board_graph_object', async () => {
    const commandBus = {
      execute: jest.fn().mockResolvedValue({ ok: true }),
    } as unknown as CommandBus;
    const queryBus = { execute: jest.fn() } as unknown as QueryBus;
    const orgQueryPort = {} as IOrganizationQueryPort;
    const classroomQueryPort = {} as IClassroomQueryPort;

    const executor = new AiActionExecutorService(
      commandBus,
      queryBus,
      orgQueryPort,
      classroomQueryPort,
    );

    const scope = {
      orgId: 'org-1',
      teacherId: 'teacher-1',
      livePermissions: [OrganizationPermission.LESSONS_MANAGE],
    };

    const mathResult = await executor.executeApprovedAction({
      scope,
      toolName: 'upsert_board_math_object',
      arguments: {
        boardId: 'brd-42',
        objectId: 'math-obj-1',
        latex: '2x + 5 = 15',
        finalAnswerLatex: 'x = 5',
      },
      correlationId: 'corr-w4-1',
    });

    expect(mathResult).toEqual({
      status: 'upserted',
      boardId: 'brd-42',
      objectId: 'math-obj-1',
      objectType: 'math_expression',
    });
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.any(UpsertBoardObjectCommand),
    );

    const graphResult = await executor.executeApprovedAction({
      scope,
      toolName: 'upsert_board_graph_object',
      arguments: {
        boardId: 'brd-42',
        objectId: 'graph-obj-1',
        equations: ['x^2 - 4*x + 3'],
      },
      correlationId: 'corr-w4-2',
    });

    expect(graphResult).toEqual({
      status: 'upserted',
      boardId: 'brd-42',
      objectId: 'graph-obj-1',
      objectType: 'graph',
    });
  });
});
