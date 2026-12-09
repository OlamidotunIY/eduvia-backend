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

  async getBoard(boardId: string, orgId?: string) {
    return this.queryBus.execute(new GetBoardByIdQuery(boardId, orgId));
  }

  async getBoardByLesson(lessonId: string, orgId?: string) {
    return this.queryBus.execute(new GetBoardByLessonIdQuery(lessonId, orgId));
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
    await this.assertBoardAccess(boardId, context);
    return this.storageService.getUploadUrl(boardId, dto.filename, dto.contentType);
  }

  async saveCanvasState(
    boardId: string,
    dto: SaveCanvasStateDto,
    context?: BoardActorContext,
  ) {
    await this.assertBoardAccess(boardId, context);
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
