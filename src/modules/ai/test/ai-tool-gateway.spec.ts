import { ForbiddenException } from '@nestjs/common';
import { AiAuditEventType, AiAuditOutcome } from '../domain';
import { OrganizationPermission } from '../../org/domain';
import { AiToolGatewayService } from '../application/services/ai-tool-gateway.service';
import { ExecuteAiReadToolCommand } from '../application/commands/execute-ai-read-tool/execute-ai-read-tool.command';
import { ExecuteAiReadToolHandler } from '../application/commands/execute-ai-read-tool/execute-ai-read-tool.handler';

describe('AiToolGatewayService & ExecuteAiReadToolHandler', () => {
  const makeGateway = (overrides?: {
    queryBus?: any;
    orgQueryPort?: any;
    userQueryPort?: any;
    classroomQueryPort?: any;
  }) => {
    const queryBus = overrides?.queryBus ?? { execute: jest.fn() };
    const orgQueryPort = overrides?.orgQueryPort ?? {
      isMember: jest.fn().mockResolvedValue(true),
    };
    const userQueryPort = overrides?.userQueryPort ?? {
      getUserById: jest.fn(),
    };
    const classroomQueryPort = overrides?.classroomQueryPort ?? {
      getStudentClassrooms: jest.fn().mockResolvedValue([]),
    };

    return {
      gateway: new AiToolGatewayService(
        queryBus,
        orgQueryPort,
        userQueryPort,
        classroomQueryPort,
      ),
      queryBus,
      orgQueryPort,
      userQueryPort,
      classroomQueryPort,
    };
  };

  it('filters read tool catalog strictly by live teacher permissions', () => {
    const { gateway } = makeGateway();

    const minimal = gateway.listPermittedReadTools([
      OrganizationPermission.AI_ASSISTANT_USE,
      OrganizationPermission.CLASSROOMS_READ,
    ]);
    expect(minimal.map((t) => t.name)).toEqual([
      'get_my_classrooms',
      'get_classroom_details',
      'get_classroom_students',
    ]);
    expect(minimal.every((t) => t.mode === 'read')).toBe(true);
  });

  it('blocks write or unknown tools and strips spoofed tenant/teacher arguments', async () => {
    const queryBus = {
      execute: jest.fn().mockResolvedValue([
        { id: 'cls-1', name: 'Algebra I', status: 'active' },
      ]),
    };
    const { gateway } = makeGateway({ queryBus });

    const res = await gateway.executeReadTool(
      {
        orgId: 'org-real',
        teacherId: 'teacher-real',
        livePermissions: [OrganizationPermission.CLASSROOMS_READ],
      },
      'get_my_classrooms',
      {
        orgId: 'org-spoof',
        teacherId: 'teacher-spoof',
        status: 'active',
      },
    );

    expect(res.total).toBe(1);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org-real',
        teacherId: 'teacher-real',
      }),
    );

    await expect(
      gateway.executeReadTool(
        {
          orgId: 'org-real',
          teacherId: 'teacher-real',
          livePermissions: Object.values(OrganizationPermission),
        },
        'delete_classroom',
        { classroomId: 'cls-1' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enforces teacher ownership on classroom reads and org membership on student profiles', async () => {
    const queryBus = {
      execute: jest.fn().mockResolvedValue({
        id: 'cls-other',
        orgId: 'org-1',
        primaryTeacherId: 'teacher-other',
      }),
    };
    const orgQueryPort = { isMember: jest.fn().mockResolvedValue(false) };
    const classroomQueryPort = {
      getStudentClassrooms: jest.fn().mockResolvedValue([{ orgId: 'org-2' }]),
    };

    const { gateway } = makeGateway({
      queryBus,
      orgQueryPort,
      classroomQueryPort,
    });

    await expect(
      gateway.executeReadTool(
        {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.CLASSROOMS_READ],
        },
        'get_classroom_students',
        { classroomId: 'cls-other' },
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      gateway.executeReadTool(
        {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.PROGRESS_READ],
        },
        'get_student_academic_profile',
        { studentId: 'external-student' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('records AIAuditLog entries on tool execution success and denial', async () => {
    const queryBus = {
      execute: jest.fn().mockResolvedValue([]),
    };
    const { gateway } = makeGateway({ queryBus });
    const auditRepo: any = { save: jest.fn().mockResolvedValue(undefined) };

    const handler = new ExecuteAiReadToolHandler(gateway, auditRepo);
    const ok = await handler.execute(
      new ExecuteAiReadToolCommand(
        'org-1',
        'teacher-1',
        'conv-1',
        'corr-1',
        [OrganizationPermission.CLASSROOMS_READ],
        'get_my_classrooms',
        {},
        'exec-123',
      ),
    );
    expect(ok.status).toBe('succeeded');
    expect(ok.executionId).toBe('exec-123');
    expect(auditRepo.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        eventType: AiAuditEventType.TOOL_EXECUTED,
        toolName: 'get_my_classrooms',
        outcome: AiAuditOutcome.SUCCESS,
      }),
    );

    await expect(
      handler.execute(
        new ExecuteAiReadToolCommand(
          'org-1',
          'teacher-1',
          'conv-1',
          'corr-2',
          [],
          'get_my_classrooms',
          {},
        ),
      ),
    ).rejects.toThrow(ForbiddenException);

    expect(auditRepo.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        eventType: AiAuditEventType.TOOL_EXECUTED,
        toolName: 'get_my_classrooms',
        outcome: AiAuditOutcome.DENIED,
      }),
    );
  });
});
