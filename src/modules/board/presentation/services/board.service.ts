import { createHmac } from 'node:crypto';
import {
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  hasOrgWideAcademicManagement,
  IClassroomQueryPort,
  IOrganizationAuthorizationQueryPort,
  PrismaService,
} from '@modules/shared';
import {
  ILearningBoardRepository,
  LearningBoardNotFoundError,
} from '../../domain';
import {
  SavePlanDto,
  SwitchModeDto,
  ImportContentDto,
  AttachQuestionDto,
  SubmitResponseDto,
  MarkResponseDto,
  GetUploadUrlDto,
  AddSectionDto,
  UpdateSectionDto,
  SaveCanvasStateDto,
} from '../dto';
import {
  SaveLessonPlanCommand,
  SaveCanvasStateCommand,
  CompleteLessonPlanCommand,
  SwitchBoardModeCommand,
  LockBoardCommand,
  UnlockBoardCommand,
  ImportBoardContentCommand,
  AttachBoardQuestionCommand,
  RemoveBoardQuestionCommand,
  AddBoardSectionCommand,
  UpdateBoardSectionCommand,
  RemoveBoardSectionCommand,
  SubmitStudentResponseCommand,
  MarkStudentResponseCommand,
} from '../../application/commands';
import {
  GetBoardByIdQuery,
  GetBoardByLessonIdQuery,
  ListBoardQuestionsQuery,
  ListStudentResponsesQuery,
  GetStudentResponseQuery,
} from '../../application/queries';
import { BoardStorageService } from '../../infrastructure/services/board-storage.service';
import { LiveKitService } from '../../infrastructure/services/livekit.service';

export interface BoardActorContext {
  orgId?: string;
  userId?: string;
  enforceTeacherOwnership?: boolean;
  requiredPermissions?: string[];
  sourceBoardId?: string;
}

@Injectable()
export class BoardService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly storageService: BoardStorageService,
    @Optional()
    private readonly liveKitService?: LiveKitService,
    @Optional()
    private readonly boardRepository?: ILearningBoardRepository,
    @Optional()
    @Inject(IClassroomQueryPort)
    private readonly classroomQueryPort?: IClassroomQueryPort,
    @Optional()
    @Inject(IOrganizationAuthorizationQueryPort)
    private readonly orgAuthQueryPort?: IOrganizationAuthorizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  private async assertBoardAccess(
    boardId: string,
    context?: BoardActorContext,
  ): Promise<void> {
    if (!context || !this.boardRepository) {
      return;
    }

    const board = await this.boardRepository.findById(boardId);
    if (!board) {
      return;
    }

    if (context.orgId && board.orgId !== context.orgId) {
      throw new LearningBoardNotFoundError({ boardId });
    }

    if (context.sourceBoardId) {
      const sourceBoard = await this.boardRepository.findById(
        context.sourceBoardId,
      );
      if (!sourceBoard || sourceBoard.orgId !== board.orgId) {
        throw new LearningBoardNotFoundError({
          boardId: context.sourceBoardId,
        });
      }
    }

    let enforceTeacherOwnership = Boolean(context.enforceTeacherOwnership);
    if (context.requiredPermissions?.length) {
      if (!context.userId || !this.orgAuthQueryPort) {
        throw new ForbiddenException(
          'You do not have permission to perform this board action',
        );
      }
      const auth = await this.orgAuthQueryPort.getEffectiveAuthorization(
        board.orgId,
        context.userId,
      );
      if (
        !auth?.isActive ||
        !context.requiredPermissions.every((permission) =>
          auth.permissions.includes(permission),
        )
      ) {
        throw new ForbiddenException(
          'You do not have permission to perform this board action',
        );
      }
      enforceTeacherOwnership = !hasOrgWideAcademicManagement(auth);
    }

    if (enforceTeacherOwnership && this.classroomQueryPort) {
      const lesson = await this.classroomQueryPort.getLessonById(
        board.lessonId,
      );
      if (
        lesson &&
        (!context.userId ||
          (lesson.teacherId !== context.userId &&
            lesson.coverTeacherId !== context.userId))
      ) {
        throw new ForbiddenException(
          'You do not have permission to modify another teacher board',
        );
      }
    }
  }

  private async resolveBoardParticipantAccess(
    orgId: string,
    lessonId: string,
    userId?: string,
  ): Promise<{
    isAuthorized: boolean;
    canManageBoard: boolean;
    isStudent: boolean;
  }> {
    if (!userId || !this.prisma) {
      return { isAuthorized: true, canManageBoard: false, isStudent: false };
    }

    const [membership, lesson] = await Promise.all([
      this.prisma.organizationMembership.findFirst({
        where: { orgId, userId, status: 'active' },
        select: { id: true, role: true },
      }),
      this.prisma.lesson.findUnique({
        where: { id: lessonId },
        select: {
          classroomId: true,
          teacherId: true,
          coverTeacherId: true,
          classroom: { select: { primaryTeacherId: true } },
        },
      }),
    ]);

    const isOrgAdmin =
      membership?.role === 'OrgOwner' || membership?.role === 'OrgAdmin';
    const isLessonTeacher =
      lesson?.teacherId === userId ||
      lesson?.coverTeacherId === userId ||
      lesson?.classroom?.primaryTeacherId === userId;
    const canManageBoard = isOrgAdmin || isLessonTeacher;

    if (canManageBoard) {
      return { isAuthorized: true, canManageBoard: true, isStudent: false };
    }

    if (lesson?.classroomId) {
      const directEnrollment = await this.prisma.studentEnrollment.findFirst({
        where: {
          classroomId: lesson.classroomId,
          studentId: userId,
          status: 'active',
        },
        select: { id: true },
      });
      if (directEnrollment) {
        return { isAuthorized: true, canManageBoard: false, isStudent: true };
      }

      const parentProfile = await this.prisma.parentProfile.findFirst({
        where: { userId },
        select: { id: true },
      });
      const parentIds = parentProfile ? [userId, parentProfile.id] : [userId];
      const childProfiles = await this.prisma.studentProfile.findMany({
        where: { parentId: { in: parentIds } },
        select: { id: true },
      });
      if (childProfiles.length > 0) {
        const childEnrollment = await this.prisma.studentEnrollment.findFirst({
          where: {
            classroomId: lesson.classroomId,
            studentId: { in: childProfiles.map((c) => c.id) },
            status: 'active',
          },
          select: { id: true },
        });
        if (childEnrollment) {
          return { isAuthorized: true, canManageBoard: false, isStudent: true };
        }
      }
    }

    return { isAuthorized: false, canManageBoard: false, isStudent: false };
  }

  async getBoard(boardId: string, orgId?: string) {
    return this.queryBus.execute(new GetBoardByIdQuery(boardId, orgId));
  }

  async getBoardByLesson(lessonId: string, orgId?: string, userId?: string) {
    const board = await this.queryBus.execute(
      new GetBoardByLessonIdQuery(lessonId, orgId),
    );
    if (userId && this.prisma) {
      const access = await this.resolveBoardParticipantAccess(
        board.orgId,
        board.lessonId,
        userId,
      );
      if (!access.isAuthorized) {
        throw new ForbiddenException(
          'You do not have access to this lesson board',
        );
      }
      return {
        ...board,
        permissions: {
          canManageBoard: access.canManageBoard,
          canWriteTeach: access.canManageBoard,
          isStudent: access.isStudent,
        },
      };
    }
    return board;
  }

  async savePlan(
    boardId: string,
    dto: SavePlanDto,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new SaveLessonPlanCommand({
        boardId,
        learningObjectives: dto.learningObjectives,
        topicsCovered: dto.topicsCovered,
        teachingNotes: dto.teachingNotes,
        homeworkDescription: dto.homeworkDescription,
      }),
    );
  }

  async completePlan(
    boardId: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new CompleteLessonPlanCommand({
        boardId,
        correlationId,
      }),
    );
  }

  async switchMode(
    boardId: string,
    dto: SwitchModeDto,
    changedBy: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new SwitchBoardModeCommand({
        boardId,
        mode: dto.mode,
        changedBy,
        lessonStatus: dto.lessonStatus,
        correlationId,
      }),
    );
  }

  async lockBoard(
    boardId: string,
    lockedBy: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new LockBoardCommand({
        boardId,
        lockedBy,
        correlationId,
      }),
    );
  }

  async unlockBoard(
    boardId: string,
    unlockedBy: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new UnlockBoardCommand({
        boardId,
        unlockedBy,
        correlationId,
      }),
    );
  }

  async importContent(
    targetBoardId: string,
    dto: ImportContentDto,
    importedBy: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(targetBoardId, {
      ...context,
      sourceBoardId: dto.sourceBoardId,
    });
    return this.commandBus.execute(
      new ImportBoardContentCommand({
        targetBoardId,
        sourceBoardId: dto.sourceBoardId,
        importedBy,
        correlationId,
      }),
    );
  }

  async listQuestions(boardId: string, context?: BoardActorContext) {
    await this.assertBoardAccess(boardId, context);
    return this.queryBus.execute(new ListBoardQuestionsQuery(boardId));
  }

  async attachQuestion(
    boardId: string,
    dto: AttachQuestionDto,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new AttachBoardQuestionCommand({
        boardId,
        questionId: dto.questionId,
        position: dto.position,
        mode: dto.mode,
        maxMarks: dto.maxMarks,
        showOptions: dto.showOptions,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        correlationId,
      }),
    );
  }

  async removeQuestion(
    boardId: string,
    boardQuestionId: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new RemoveBoardQuestionCommand({
        boardId,
        boardQuestionId,
        correlationId,
      }),
    );
  }

  async addSection(
    boardId: string,
    dto: AddSectionDto,
    createdBy: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new AddBoardSectionCommand({
        boardId,
        type: dto.type,
        content: dto.content,
        position: dto.position,
        createdBy,
        isTeacherOnly: dto.isTeacherOnly,
        correlationId,
      }),
    );
  }

  async updateSection(
    boardId: string,
    sectionId: string,
    dto: UpdateSectionDto,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new UpdateBoardSectionCommand({
        boardId,
        sectionId,
        content: dto.content,
        correlationId,
      }),
    );
  }

  async removeSection(
    boardId: string,
    sectionId: string,
    correlationId?: string,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    return this.commandBus.execute(
      new RemoveBoardSectionCommand({
        boardId,
        sectionId,
        correlationId,
      }),
    );
  }

  async submitResponse(
    boardQuestionId: string,
    studentId: string,
    dto: SubmitResponseDto,
    correlationId?: string,
  ) {
    return this.commandBus.execute(
      new SubmitStudentResponseCommand({
        boardQuestionId,
        studentId,
        responseType: dto.responseType,
        textContent: dto.textContent,
        imageUrl: dto.imageUrl,
        selectedOption: dto.selectedOption,
        correlationId,
      }),
    );
  }

  async listResponses(boardQuestionId: string) {
    return this.queryBus.execute(
      new ListStudentResponsesQuery(boardQuestionId),
    );
  }

  async getResponse(boardQuestionId: string, studentId: string) {
    return this.queryBus.execute(
      new GetStudentResponseQuery(boardQuestionId, studentId),
    );
  }

  async markResponse(
    responseId: string,
    teacherId: string,
    dto: MarkResponseDto,
    correlationId?: string,
    boardId?: string,
  ) {
    if (boardId) {
      await this.assertBoardAccess(boardId, {
        userId: teacherId,
        requiredPermissions: ['assessments:mark'],
      });
    }
    return this.commandBus.execute(
      new MarkStudentResponseCommand({
        responseId,
        marksAwarded: dto.marksAwarded,
        maxMarks: dto.maxMarks,
        markedBy: teacherId,
        feedback: dto.feedback,
        correlationId,
      }),
    );
  }

  async getUploadUrl(
    boardId: string,
    dto: GetUploadUrlDto,
    context?: BoardActorContext,
  ) {
    const board = this.boardRepository
      ? await this.boardRepository.findById(boardId)
      : null;
    if (board && context?.userId && this.prisma) {
      const access = await this.resolveBoardParticipantAccess(
        board.orgId,
        board.lessonId,
        context.userId,
      );
      if (!access.isAuthorized) {
        throw new ForbiddenException(
          'You do not have permission to upload to this board',
        );
      }
    } else {
      await this.assertBoardAccess(boardId, context);
    }
    return this.storageService.getUploadUrl(boardId, dto.filename, dto.contentType);
  }

  async saveCanvasState(
    boardId: string,
    dto: SaveCanvasStateDto,
    context?: BoardActorContext,
  ) {
    const board = this.boardRepository
      ? await this.boardRepository.findById(boardId)
      : null;

    if (board && context?.userId && this.prisma) {
      const access = await this.resolveBoardParticipantAccess(
        board.orgId,
        board.lessonId,
        context.userId,
      );
      if (!access.isAuthorized) {
        throw new ForbiddenException(
          'You do not have permission to modify this lesson board',
        );
      }

      if (access.isStudent && !access.canManageBoard) {
        // Enrolled students may ONLY persist strokes/objects inside their own
        // classwork:<userId> or assignment:<userId> workspaces — never Teach/shared.
        const uid = context.userId;
        const isOwnWorkspace = (wk: unknown): boolean =>
          typeof wk === 'string' &&
          (wk === `classwork:${uid}` ||
            wk === `assignment:${uid}` ||
            wk.startsWith(`classwork:${uid}:`) ||
            wk.startsWith(`assignment:${uid}:`));

        const existing = (board.canvasState ?? {}) as Record<string, unknown>;
        const existingStrokes = Array.isArray(existing.strokes)
          ? (existing.strokes as Array<Record<string, unknown>>)
          : [];
        const existingObjects = Array.isArray(existing.objects)
          ? (existing.objects as Array<Record<string, unknown>>)
          : [];

        const incomingStrokes = (Array.isArray(dto.strokes) ? dto.strokes : []).filter(
          (s) => isOwnWorkspace((s as Record<string, unknown>)?.workspaceKey),
        );
        const mergedStrokes = [
          ...existingStrokes.filter((s) => !isOwnWorkspace(s?.workspaceKey)),
          ...incomingStrokes,
        ];

        const incomingObjects = Array.isArray(dto.objects)
          ? dto.objects.filter((o) =>
              isOwnWorkspace((o as Record<string, unknown>)?.workspaceKey),
            )
          : null;
        const mergedObjects = incomingObjects
          ? [
              ...existingObjects.filter((o) => !isOwnWorkspace(o?.workspaceKey)),
              ...incomingObjects,
            ]
          : existingObjects;

        return this.commandBus.execute(
          new SaveCanvasStateCommand({
            boardId,
            canvasState: {
              ...existing,
              strokes: mergedStrokes,
              objects: mergedObjects,
            },
          }),
        );
      }
    } else {
      await this.assertBoardAccess(boardId, context);
    }

    return this.commandBus.execute(
      new SaveCanvasStateCommand({
        boardId,
        canvasState: {
          strokes: Array.isArray(dto.strokes) ? dto.strokes : [],
          ...(Array.isArray(dto.objects) ? { objects: dto.objects } : {}),
          surfaceStyle: dto.surfaceStyle,
          boardBgColor: dto.boardBgColor,
          notebookWidthMode: dto.notebookWidthMode,
          notebookPages: dto.notebookPages,
        },
      }),
    );
  }

  async recordAttendanceJoin(
    boardId: string,
    actor: { userId: string; role: 'teacher' | 'student' },
  ): Promise<{ recorded: boolean; status?: string }> {
    if (!this.prisma || !this.boardRepository) {
      return { recorded: false };
    }
    const board = await this.boardRepository.findById(boardId);
    if (!board) return { recorded: false };

    const lesson = await this.prisma.lesson.findUnique({
      where: { id: board.lessonId },
      select: {
        id: true,
        scheduledAt: true,
        durationMins: true,
        status: true,
        teacherJoinedAt: true,
        studentJoinedAt: true,
      },
    });
    if (!lesson) return { recorded: false };

    const now = new Date();
    const graceStartMs = lesson.scheduledAt.getTime() - 10 * 60_000;
    const endMs =
      lesson.scheduledAt.getTime() + (lesson.durationMins || 60) * 60_000;

    // Early prep join before the 10-min grace window: allowed freely, does NOT start clock or record attendance
    if (now.getTime() < graceStartMs || now.getTime() > endMs) {
      return { recorded: false, status: lesson.status };
    }

    if (actor.role === 'teacher' && !lesson.teacherJoinedAt) {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { teacherJoinedAt: now },
      });
      return { recorded: true, status: lesson.status };
    }

    if (actor.role === 'student' && !lesson.studentJoinedAt) {
      await this.prisma.lesson.update({
        where: { id: lesson.id },
        data: { studentJoinedAt: now },
      });
      return { recorded: true, status: lesson.status };
    }

    return { recorded: false, status: lesson.status };
  }

  async issueCodeSession(
    boardId: string,
    actor: { userId: string; role: 'teacher' | 'student' },
    workspaceKey: string,
  ): Promise<{
    engineUrl: string;
    workspaceId: string;
    token: string;
    canWrite: boolean;
  }> {
    const board = this.boardRepository
      ? await this.boardRepository.findById(boardId)
      : null;
    if (!board) {
      throw new LearningBoardNotFoundError({ boardId });
    }

    const safeKey = (workspaceKey || 'shared').replace(/[^a-zA-Z0-9:_-]/g, '_');
    const workspaceId = `${board.lessonId}__${safeKey.replace(/:/g, '_')}`;
    const canWrite =
      actor.role === 'teacher' ||
      safeKey.startsWith('classwork:') ||
      safeKey.startsWith('assignment:');

    const secret =
      process.env.CODE_ENGINE_JWT_SECRET?.trim() ||
      process.env.JWT_SECRET?.trim() ||
      'eduvia-code-engine-dev-secret';

    const header = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const nowSec = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        sub: actor.userId,
        role: actor.role,
        canWrite,
        workspaceId,
        boardId,
        lessonId: board.lessonId,
        orgId: board.orgId,
        workspaceKey: safeKey,
        iat: nowSec,
        exp: nowSec + 6 * 3600,
      }),
    ).toString('base64url');
    const sig = createHmac('sha256', secret)
      .update(`${header}.${payload}`)
      .digest('base64url');

    const engineUrl =
      process.env.CODE_ENGINE_PUBLIC_URL?.trim() ||
      'https://api.eduvia.name.ng/code-engine';

    return {
      engineUrl,
      workspaceId,
      token: `${header}.${payload}.${sig}`,
      canWrite,
    };
  }

  async issueLiveKitToken(
    boardId: string,
    actor: { userId: string; displayName: string; role: 'teacher' | 'student' },
  ) {
    if (!this.liveKitService) {
      throw new ForbiddenException('LiveKit service is not configured.');
    }
    const board = this.boardRepository
      ? await this.boardRepository.findById(boardId)
      : null;
    if (!board) {
      throw new LearningBoardNotFoundError({ boardId });
    }
    await this.recordAttendanceJoin(boardId, {
      userId: actor.userId,
      role: actor.role,
    });
    return this.liveKitService.issueToken({
      roomName: `lesson:${board.lessonId}`,
      identity: actor.userId,
      name: actor.displayName || actor.userId,
      role: actor.role,
    });
  }

  async muteLiveKitParticipant(
    boardId: string,
    input: { targetIdentity: string; trackSid: string; muted: boolean },
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
    if (!this.liveKitService) {
      throw new ForbiddenException('LiveKit service is not configured.');
    }
    const board = this.boardRepository
      ? await this.boardRepository.findById(boardId)
      : null;
    if (!board) {
      throw new LearningBoardNotFoundError({ boardId });
    }
    return this.liveKitService.muteParticipantTrack({
      roomName: `lesson:${board.lessonId}`,
      targetIdentity: input.targetIdentity,
      trackSid: input.trackSid,
      muted: input.muted,
    });
  }
}
