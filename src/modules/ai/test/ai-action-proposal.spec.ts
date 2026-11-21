import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { BusinessRuleViolationError } from '@modules/shared/domain';
import { OrganizationPermission } from '../../org/domain';
import {
  AiActionProposal,
  AiActionProposalStatus,
  AiActionRiskLevel,
  AiDelegationCategory,
  AiDelegationMode,
  AiTeacherDelegationPolicy,
  computeCanonicalArgumentsHash,
} from '../domain';
import { AiActionExecutorService } from '../application/services/ai-action-executor.service';
import { ProposeAiActionCommand } from '../application/commands/propose-ai-action/propose-ai-action.command';
import { ProposeAiActionHandler } from '../application/commands/propose-ai-action/propose-ai-action.handler';
import { ApproveAiActionProposalCommand } from '../application/commands/approve-ai-action-proposal/approve-ai-action-proposal.command';
import { ApproveAiActionProposalHandler } from '../application/commands/approve-ai-action-proposal/approve-ai-action-proposal.handler';
import { RejectAiActionProposalCommand } from '../application/commands/reject-ai-action-proposal/reject-ai-action-proposal.command';
import { RejectAiActionProposalHandler } from '../application/commands/reject-ai-action-proposal/reject-ai-action-proposal.handler';

describe('Phase 5 Action Proposals & Dual-Gate Authorization', () => {
  const makeProposalRepo = () => {
    const store = new Map<string, AiActionProposal>();
    return {
      store,
      findById: jest.fn(async (id: string) => store.get(id) ?? null),
      save: jest.fn(async (entity: AiActionProposal) => {
        store.set(entity.id.unpack(), entity);
      }),
      findByOrgTeacherIdempotencyKey: jest.fn(
        async (orgId: string, teacherId: string, idemKey: string) => {
          for (const p of store.values()) {
            if (
              p.orgId === orgId &&
              p.teacherId === teacherId &&
              p.idempotencyKey === idemKey
            ) {
              return p;
            }
          }
          return null;
        },
      ),
    };
  };

  const makeExecutorMocks = () => {
    const commandBus = { execute: jest.fn().mockResolvedValue('cmd-res-1') };
    const queryBus = { execute: jest.fn() };
    const orgQueryPort = { isMember: jest.fn().mockResolvedValue(true) };
    const executor = new AiActionExecutorService(
      commandBus as any,
      queryBus as any,
      orgQueryPort as any,
    );
    return { executor, commandBus, queryBus, orgQueryPort };
  };

  it('computes key-order-invariant canonical SHA-256 argument hashes', () => {
    const hashA = computeCanonicalArgumentsHash({
      b: 2,
      a: 1,
      nested: { z: 'last', a: 'first' },
    });
    const hashB = computeCanonicalArgumentsHash({
      nested: { a: 'first', z: 'last' },
      a: 1,
      b: 2,
    });
    expect(hashA).toBe(hashB);
    expect(hashA).toHaveLength(64);

    const proposal = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      correlationId: 'corr-1',
      idempotencyKey: 'idem-1',
      toolName: 'schedule_lesson',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      riskLevel: AiActionRiskLevel.LOW,
      requiredPermission: OrganizationPermission.LESSONS_SCHEDULE,
      arguments: { classroomId: 'cls-1', scheduledAt: '2026-11-25T10:00:00Z' },
      humanSummary: 'Schedule lesson',
    });
    expect(proposal.verifyArgumentsIntegrity()).toBe(true);
    proposal.arguments.classroomId = 'tampered';
    expect(proposal.verifyArgumentsIntegrity()).toBe(false);
  });

  it('creates pending_approval proposal by default and strips spoofed tenant fields', async () => {
    const proposalRepo = makeProposalRepo();
    const executionRepo = {
      save: jest.fn(),
      countRecentAutoExecutions: jest.fn().mockResolvedValue(0),
    };
    const policyRepo = {
      findByOrgTeacherCategory: jest.fn().mockResolvedValue(null),
    };
    const auditRepo = { save: jest.fn() };
    const { executor, commandBus } = makeExecutorMocks();

    const handler = new ProposeAiActionHandler(
      proposalRepo as any,
      executionRepo as any,
      policyRepo as any,
      auditRepo as any,
      executor,
    );

    const result = await handler.execute(
      new ProposeAiActionCommand(
        'org-real',
        'teacher-real',
        'conv-1',
        'corr-1',
        [OrganizationPermission.LESSONS_SCHEDULE],
        'schedule_lesson',
        {
          orgId: 'org-spoof',
          teacherId: 'teacher-spoof',
          classroomId: 'cls-1',
          scheduledAt: '2026-11-25T10:00:00.000Z',
        },
        'Schedule lesson for cls-1',
        'idem-prop-1',
      ),
    );

    expect(result.autoExecuted).toBe(false);
    expect(result.proposal.status).toBe(AiActionProposalStatus.PENDING_APPROVAL);
    expect(result.proposal.arguments).toEqual({
      classroomId: 'cls-1',
      scheduledAt: '2026-11-25T10:00:00.000Z',
    });
    expect(commandBus.execute).not.toHaveBeenCalled();

    const replay = await handler.execute(
      new ProposeAiActionCommand(
        'org-real',
        'teacher-real',
        'conv-1',
        'corr-1',
        [OrganizationPermission.LESSONS_SCHEDULE],
        'schedule_lesson',
        { classroomId: 'cls-1', scheduledAt: '2026-11-25T10:00:00.000Z' },
        'Schedule lesson for cls-1',
        'idem-prop-1',
      ),
    );
    expect(replay.proposal.id).toBe(result.proposal.id);
    expect(proposalRepo.save).toHaveBeenCalledTimes(1);
  });

  it('auto-executes low-risk action when pre_authorized, but forces confirmation on alwaysRequireApproval actions', async () => {
    const proposalRepo = makeProposalRepo();
    const executionRepo = {
      save: jest.fn(),
      countRecentAutoExecutions: jest.fn().mockResolvedValue(0),
    };
    const policy = AiTeacherDelegationPolicy.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      mode: AiDelegationMode.PRE_AUTHORIZED,
    });
    const policyRepo = {
      findByOrgTeacherCategory: jest.fn().mockResolvedValue(policy),
    };
    const auditRepo = { save: jest.fn() };
    const { executor, commandBus, queryBus } = makeExecutorMocks();
    queryBus.execute.mockResolvedValue({
      id: 'cls-1',
      primaryTeacherId: 'teacher-1',
    });

    const handler = new ProposeAiActionHandler(
      proposalRepo as any,
      executionRepo as any,
      policyRepo as any,
      auditRepo as any,
      executor,
    );

    const lowRiskRes = await handler.execute(
      new ProposeAiActionCommand(
        'org-1',
        'teacher-1',
        'conv-1',
        'corr-1',
        [
          OrganizationPermission.LESSONS_SCHEDULE,
          OrganizationPermission.LESSONS_MANAGE,
        ],
        'schedule_lesson',
        { classroomId: 'cls-1', scheduledAt: '2026-11-25T10:00:00.000Z' },
        'Schedule lesson',
        'idem-auto-1',
      ),
    );

    expect(lowRiskRes.autoExecuted).toBe(true);
    expect(lowRiskRes.proposal.status).toBe(AiActionProposalStatus.EXECUTED);
    expect(lowRiskRes.execution?.autoExecuted).toBe(true);
    expect(commandBus.execute).toHaveBeenCalledTimes(1);

    const highRiskRes = await handler.execute(
      new ProposeAiActionCommand(
        'org-1',
        'teacher-1',
        'conv-1',
        'corr-1',
        [
          OrganizationPermission.LESSONS_SCHEDULE,
          OrganizationPermission.LESSONS_MANAGE,
        ],
        'cancel_lesson',
        { lessonId: 'les-1', reason: 'Teacher illness' },
        'Cancel lesson les-1',
        'idem-high-1',
      ),
    );

    expect(highRiskRes.autoExecuted).toBe(false);
    expect(highRiskRes.proposal.status).toBe(
      AiActionProposalStatus.PENDING_APPROVAL,
    );
    expect(commandBus.execute).toHaveBeenCalledTimes(1);
  });

  it('enforces expiry, live RBAC, ownership, and rejection workflows on teacher actions', async () => {
    const proposalRepo = makeProposalRepo();
    const executionRepo = { save: jest.fn() };
    const auditRepo = { save: jest.fn() };
    const { executor, queryBus, commandBus } = makeExecutorMocks();
    queryBus.execute.mockResolvedValue({
      id: 'les-1',
      teacherId: 'teacher-1',
      coverTeacherId: null,
    });

    const expired = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      correlationId: 'corr-1',
      idempotencyKey: 'idem-exp',
      toolName: 'cancel_lesson',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      riskLevel: AiActionRiskLevel.HIGH,
      requiredPermission: OrganizationPermission.LESSONS_MANAGE,
      arguments: { lessonId: 'les-1', reason: 'Rescheduled' },
      humanSummary: 'Cancel lesson',
      ttlMs: -5000,
    });
    await proposalRepo.save(expired);

    const approveHandler = new ApproveAiActionProposalHandler(
      proposalRepo as any,
      executionRepo as any,
      auditRepo as any,
      executor,
      {
        getEffectiveAuthorization: jest.fn().mockResolvedValue({
          isActive: true,
          permissions: [OrganizationPermission.LESSONS_MANAGE],
        }),
      } as any,
    );

    await expect(
      approveHandler.execute(
        new ApproveAiActionProposalCommand(
          expired.id.unpack(),
          'org-1',
          'teacher-1',
          [],
        ),
      ),
    ).rejects.toThrow(BusinessRuleViolationError);
    expect(expired.status).toBe(AiActionProposalStatus.EXPIRED);

    const valid = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      correlationId: 'corr-2',
      idempotencyKey: 'idem-ok',
      toolName: 'cancel_lesson',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      riskLevel: AiActionRiskLevel.HIGH,
      requiredPermission: OrganizationPermission.LESSONS_MANAGE,
      arguments: { lessonId: 'les-1', reason: 'Conflict' },
      humanSummary: 'Cancel lesson les-1',
    });
    await proposalRepo.save(valid);

    await expect(
      approveHandler.execute(
        new ApproveAiActionProposalCommand(
          valid.id.unpack(),
          'org-1',
          'other-teacher',
          [OrganizationPermission.LESSONS_MANAGE],
        ),
      ),
    ).rejects.toThrow(ForbiddenException);

    const approved = await approveHandler.execute(
      new ApproveAiActionProposalCommand(
        valid.id.unpack(),
        'org-1',
        'teacher-1',
        [],
      ),
    );
    expect(approved.status).toBe(AiActionProposalStatus.EXECUTED);
    expect(commandBus.execute).toHaveBeenCalledTimes(1);

    const toReject = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      correlationId: 'corr-3',
      idempotencyKey: 'idem-rej',
      toolName: 'pause_classroom',
      category: AiDelegationCategory.CLASSROOM_MANAGEMENT,
      riskLevel: AiActionRiskLevel.MEDIUM,
      requiredPermission: OrganizationPermission.CLASSROOMS_UPDATE,
      arguments: { classroomId: 'cls-1' },
      humanSummary: 'Pause classroom',
    });
    await proposalRepo.save(toReject);

    const rejectHandler = new RejectAiActionProposalHandler(
      proposalRepo as any,
      auditRepo as any,
    );
    const rejected = await rejectHandler.execute(
      new RejectAiActionProposalCommand(
        toReject.id.unpack(),
        'org-1',
        'teacher-1',
        'Not needed today',
      ),
    );
    expect(rejected.status).toBe(AiActionProposalStatus.REJECTED);
    expect(rejected.rejectionReason).toBe('Not needed today');
  });

  it('blocks direct parent conversations and resolves boardId cleanly on save_lesson_plan', async () => {
    const { executor, queryBus, commandBus } = makeExecutorMocks();

    queryBus.execute.mockResolvedValueOnce({
      id: 'conv-parent',
      orgId: 'org-1',
      classroomId: null,
      parentId: 'parent-1',
    });

    await expect(
      executor.executeApprovedAction({
        scope: {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.CONVERSATIONS_MANAGE],
        },
        toolName: 'send_classroom_message',
        arguments: { conversationId: 'conv-parent', content: 'Hello parent' },
        correlationId: 'corr-msg',
      }),
    ).rejects.toThrow(ForbiddenException);

    queryBus.execute
      .mockResolvedValueOnce({
        id: 'les-1',
        teacherId: 'teacher-1',
        coverTeacherId: null,
      })
      .mockResolvedValueOnce({ id: 'board-99' });

    const planRes = await executor.executeApprovedAction({
      scope: {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [OrganizationPermission.LESSONS_MANAGE],
      },
      toolName: 'save_lesson_plan',
      arguments: {
        lessonId: 'les-1',
        learningObjectives: 'Understand photosynthesis',
      },
      correlationId: 'corr-plan',
    });

    expect(planRes.boardId).toBe('board-99');
    expect(commandBus.execute).toHaveBeenCalledTimes(1);

    await expect(
      executor.executeApprovedAction({
        scope: {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.LESSONS_MANAGE],
        },
        toolName: 'save_lesson_plan',
        arguments: { learningObjectives: 'Missing ids' },
        correlationId: 'corr-plan-err',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
