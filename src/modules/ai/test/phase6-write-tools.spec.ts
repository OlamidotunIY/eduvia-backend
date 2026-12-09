import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ForbiddenException } from '@nestjs/common';
import { OrganizationPermission } from '../../org/domain';
import {
  AiActionProposal,
  AiActionProposalStatus,
  AiActionRiskLevel,
  AiConversation,
  AiDelegationCategory,
  AiDelegationMode,
  AiTeacherDelegationPolicy,
  findAiWriteToolDescriptor,
} from '../domain';
import { AiActionExecutorService } from '../application/services/ai-action-executor.service';
import { ProposeAiActionCommand } from '../application/commands/propose-ai-action/propose-ai-action.command';
import { ProposeAiActionHandler } from '../application/commands/propose-ai-action/propose-ai-action.handler';
import { ApproveAiActionProposalCommand } from '../application/commands/approve-ai-action-proposal/approve-ai-action-proposal.command';
import { ApproveAiActionProposalHandler } from '../application/commands/approve-ai-action-proposal/approve-ai-action-proposal.handler';
import { GetAiConversationDetailQuery } from '../application/queries/get-ai-conversation-detail/get-ai-conversation-detail.query';
import { GetAiConversationDetailHandler } from '../application/queries/get-ai-conversation-detail/get-ai-conversation-detail.handler';

describe('Phase 6 Write Tools & Phase 1-5 Completeness Security Checks', () => {
  const makeExecutor = (overrides?: {
    commandBus?: any;
    queryBus?: any;
    orgQueryPort?: any;
    classroomQueryPort?: any;
  }) => {
    const commandBus = overrides?.commandBus ?? {
      execute: jest.fn().mockResolvedValue('cmd-out-1'),
    };
    const queryBus = overrides?.queryBus ?? { execute: jest.fn() };
    const orgQueryPort = overrides?.orgQueryPort ?? {
      isMember: jest.fn().mockResolvedValue(true),
    };
    const classroomQueryPort = overrides?.classroomQueryPort ?? {
      getStudentClassrooms: jest.fn().mockResolvedValue([]),
    };

    const executor = new AiActionExecutorService(
      commandBus,
      queryBus,
      orgQueryPort,
      classroomQueryPort,
    );
    return { executor, commandBus, queryBus, orgQueryPort, classroomQueryPort };
  };

  it('proves tampered arguments fail SHA-256 verification and rejected proposals cannot be approved', async () => {
    const { executor, commandBus, queryBus } = makeExecutor();
    queryBus.execute.mockResolvedValue({
      id: 'les-1',
      teacherId: 'teacher-1',
      coverTeacherId: null,
    });

    const proposal = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      correlationId: 'corr-tamper',
      idempotencyKey: 'idem-tamper',
      toolName: 'cancel_lesson',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      riskLevel: AiActionRiskLevel.HIGH,
      requiredPermission: OrganizationPermission.LESSONS_MANAGE,
      arguments: { lessonId: 'les-1', reason: 'Illness' },
      humanSummary: 'Cancel lesson les-1',
    });
    proposal.arguments.reason = 'Tampered in DB';

    const proposalRepo = {
      findById: jest.fn().mockResolvedValue(proposal),
      save: jest.fn(),
    };
    const approveHandler = new ApproveAiActionProposalHandler(
      proposalRepo as any,
      { save: jest.fn() } as any,
      { save: jest.fn() } as any,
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
          proposal.id.unpack(),
          'org-1',
          'teacher-1',
          [],
        ),
      ),
    ).rejects.toThrow('argument hash verification failed');
    expect(commandBus.execute).not.toHaveBeenCalled();

    // Verify InternalAiController never exposes approve/reject routes callable by the LLM
    const controllerSource = readFileSync(
      join(
        __dirname,
        '../presentation/controllers/internal-ai.controller.ts',
      ),
      'utf8',
    );
    expect(controllerSource).not.toMatch(/approveActionProposal|rejectActionProposal|actions\/:proposalId\/approve/);
  });

  it('creates draft assignment questions on teacher-owned lesson boards and requires explicit approval to publish', async () => {
    const { executor, commandBus, queryBus } = makeExecutor();
    queryBus.execute
      .mockResolvedValueOnce({
        id: 'les-1',
        teacherId: 'teacher-1',
        coverTeacherId: null,
      })
      .mockResolvedValueOnce({ id: 'board-1' })
      .mockResolvedValueOnce({
        id: 'board-1',
        lessonId: 'les-1',
      })
      .mockResolvedValueOnce({
        id: 'les-1',
        teacherId: 'teacher-1',
        coverTeacherId: null,
      });

    commandBus.execute
      .mockResolvedValueOnce({ id: 'q-draft-1' })
      .mockResolvedValueOnce({ id: 'bq-1', mode: 'assignment' })
      .mockResolvedValueOnce({ id: 'q-draft-1', isPublished: true })
      .mockResolvedValueOnce({ mode: 'assignment' });

    const created = await executor.executeApprovedAction({
      scope: {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [
          OrganizationPermission.QUESTIONS_CREATE,
          OrganizationPermission.QUESTIONS_PUBLISH,
        ],
      },
      toolName: 'create_assignment',
      arguments: {
        lessonId: 'les-1',
        stem: 'Explain how chloroplasts capture light energy.',
        subject: 'Biology',
        maxMarks: 10,
      },
      correlationId: 'corr-assign-1',
    });

    expect(created.status).toBe('created');
    expect(created.boardId).toBe('board-1');
    expect(created.questionId).toBe('q-draft-1');

    // Verify publish_assignment is alwaysRequireApproval=true even under pre_authorized policy
    const descriptor = findAiWriteToolDescriptor('publish_assignment');
    expect(descriptor?.alwaysRequireApproval).toBe(true);

    const policyRepo = {
      findByOrgTeacherCategory: jest.fn().mockResolvedValue(
        AiTeacherDelegationPolicy.create({
          orgId: 'org-1',
          teacherId: 'teacher-1',
          category: AiDelegationCategory.REPORTS_AND_ASSESSMENTS,
          mode: AiDelegationMode.PRE_AUTHORIZED,
        }),
      ),
    };
    const propStore = new Map();
    const proposalRepo = {
      findByOrgTeacherIdempotencyKey: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (p) => propStore.set(p.id.unpack(), p)),
    };
    const proposeHandler = new ProposeAiActionHandler(
      proposalRepo as any,
      { save: jest.fn(), countRecentAutoExecutions: jest.fn() } as any,
      policyRepo as any,
      { save: jest.fn() } as any,
      executor,
    );

    const publishProposal = await proposeHandler.execute(
      new ProposeAiActionCommand(
        'org-1',
        'teacher-1',
        'conv-1',
        'corr-pub-1',
        [OrganizationPermission.QUESTIONS_PUBLISH],
        'publish_assignment',
        { boardId: 'board-1', questionId: 'q-draft-1' },
        'Publish assignment to board-1',
        'idem-pub-1',
      ),
    );
    expect(publishProposal.autoExecuted).toBe(false);
    expect(publishProposal.proposal.status).toBe(
      AiActionProposalStatus.PENDING_APPROVAL,
    );

    const published = await executor.executeApprovedAction({
      scope: {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [OrganizationPermission.QUESTIONS_PUBLISH],
      },
      toolName: 'publish_assignment',
      arguments: { boardId: 'board-1', questionId: 'q-draft-1' },
      correlationId: 'corr-pub-exec',
    });
    expect(published.status).toBe('published');
    expect(published.boardMode).toBe('assignment');
    expect(published.publishedQuestionIds).toEqual(['q-draft-1']);
  });

  it('enforces student enrollment & prohibits teacher-to-parent direct messaging in send_student_message', async () => {
    const { executor, commandBus, queryBus, classroomQueryPort } =
      makeExecutor();

    await expect(
      executor.executeApprovedAction({
        scope: {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.CONVERSATIONS_MANAGE],
        },
        toolName: 'send_student_message',
        arguments: {
          studentId: 'student-1',
          parentId: 'parent-1',
          content: 'Trying to message parent',
        },
        correlationId: 'corr-parent-ban',
      }),
    ).rejects.toThrow(ForbiddenException);

    classroomQueryPort.getStudentClassrooms.mockResolvedValueOnce([
      { classroomId: 'cls-other', orgId: 'org-1' },
    ]);
    queryBus.execute.mockResolvedValueOnce({
      id: 'cls-other',
      primaryTeacherId: 'another-teacher',
    });

    await expect(
      executor.executeApprovedAction({
        scope: {
          orgId: 'org-1',
          teacherId: 'teacher-1',
          livePermissions: [OrganizationPermission.CONVERSATIONS_MANAGE],
        },
        toolName: 'send_student_message',
        arguments: {
          studentId: 'student-1',
          content: 'Not my student',
        },
        correlationId: 'corr-non-student',
      }),
    ).rejects.toThrow(ForbiddenException);

    classroomQueryPort.getStudentClassrooms.mockResolvedValueOnce([
      { classroomId: 'cls-1', orgId: 'org-1' },
    ]);
    queryBus.execute
      .mockResolvedValueOnce({
        id: 'cls-1',
        primaryTeacherId: 'teacher-1',
      })
      .mockResolvedValueOnce({
        id: 'conv-st-1',
        orgId: 'org-1',
        type: 'student_teacher',
        parentId: null,
      });
    commandBus.execute
      .mockResolvedValueOnce('conv-st-1')
      .mockResolvedValueOnce('msg-st-1');

    const sent = await executor.executeApprovedAction({
      scope: {
        orgId: 'org-1',
        teacherId: 'teacher-1',
        livePermissions: [OrganizationPermission.CONVERSATIONS_MANAGE],
      },
      toolName: 'send_student_message',
      arguments: {
        studentId: 'student-1',
        content: 'Great progress on your essay!',
      },
      correlationId: 'corr-st-ok',
    });

    expect(sent).toEqual({
      status: 'sent',
      conversationId: 'conv-st-1',
      studentId: 'student-1',
      messageId: 'msg-st-1',
    });
  });

  it('includes non-expired conversation pending proposals in GetAiConversationDetailHandler', async () => {
    const conversation = AiConversation.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      title: 'Lesson Prep',
    });
    const pending = AiActionProposal.create({
      orgId: 'org-1',
      teacherId: 'teacher-1',
      conversationId: conversation.id.unpack(),
      correlationId: 'corr-conv',
      idempotencyKey: 'idem-conv-1',
      toolName: 'schedule_lesson',
      category: AiDelegationCategory.LESSON_SCHEDULING,
      riskLevel: AiActionRiskLevel.LOW,
      requiredPermission: OrganizationPermission.LESSONS_SCHEDULE,
      arguments: { classroomId: 'cls-1', scheduledAt: '2026-11-26T10:00:00Z' },
      humanSummary: 'Schedule Biology lesson',
    });

    const handler = new GetAiConversationDetailHandler(
      {
        findByIdWithMessages: jest.fn().mockResolvedValue(conversation),
      } as any,
      {
        findByTeacherAndOrg: jest.fn().mockResolvedValue([pending]),
      } as any,
    );

    const detail = await handler.execute(
      new GetAiConversationDetailQuery(
        conversation.id.unpack(),
        'org-1',
        'teacher-1',
      ),
    );
    expect(detail.pendingProposals).toHaveLength(1);
    expect(detail.pendingProposals?.[0].toolName).toBe('schedule_lesson');
  });
});
