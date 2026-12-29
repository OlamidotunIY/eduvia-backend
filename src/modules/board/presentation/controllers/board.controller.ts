import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  CorrelationId,
  CurrentOrganizationAuthorization,
  CurrentUser,
  hasOrgWideAcademicManagement,
  OrganizationPermissionGuard,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import { OrganizationPermission } from '../../../org/domain';
import { BoardService } from '../services/board.service';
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

@Controller()
@UseGuards(AuthGuard, OrganizationPermissionGuard)
export class BoardController {
  constructor(private readonly boardService: BoardService) {}

  private orgBoardActor(
    organizationId: string,
    user: CurrentUserPayload,
    auth?: OrganizationAuthorizationDTO,
  ) {
    return {
      orgId: organizationId,
      userId: user.userId ?? user.sub,
      enforceTeacherOwnership: !hasOrgWideAcademicManagement(auth),
    };
  }

  // ---------------------------------------------------------------------------
  // Organization-scoped endpoints
  // ---------------------------------------------------------------------------

  @Get('organizations/:organizationId/boards/:boardId')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async getBoard(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
  ) {
    return this.boardService.getBoard(boardId, organizationId);
  }

  @Post('organizations/:organizationId/boards/:boardId/plan')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async savePlan(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Body() dto: SavePlanDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.savePlan(
      boardId,
      dto,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/plan/complete')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async completePlan(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.completePlan(
      boardId,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/mode')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async switchMode(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Body() dto: SwitchModeDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.switchMode(
      boardId,
      dto,
      user.userId ?? user.sub,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/lock')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async lockBoard(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.lockBoard(
      boardId,
      user.userId ?? user.sub,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/unlock')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async unlockBoard(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.unlockBoard(
      boardId,
      user.userId ?? user.sub,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/import')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async importContent(
    @Param('organizationId') organizationId: string,
    @Param('boardId') targetBoardId: string,
    @Body() dto: ImportContentDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.importContent(
      targetBoardId,
      dto,
      user.userId ?? user.sub,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('organizations/:organizationId/boards/:boardId/sections')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async addSection(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Body() dto: AddSectionDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.addSection(
      boardId,
      dto,
      user.userId ?? user.sub,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Patch('organizations/:organizationId/boards/:boardId/sections/:sectionId')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async updateSection(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Param('sectionId') sectionId: string,
    @Body() dto: UpdateSectionDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.updateSection(
      boardId,
      sectionId,
      dto,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Delete('organizations/:organizationId/boards/:boardId/sections/:sectionId')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async removeSection(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Param('sectionId') sectionId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.removeSection(
      boardId,
      sectionId,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Get('organizations/:organizationId/boards/:boardId/questions')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async listQuestions(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
  ) {
    return this.boardService.listQuestions(boardId, { orgId: organizationId });
  }

  @Post('organizations/:organizationId/boards/:boardId/questions')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async attachQuestion(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Body() dto: AttachQuestionDto,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.attachQuestion(
      boardId,
      dto,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Delete('organizations/:organizationId/boards/:boardId/questions/:bqId')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async removeQuestion(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Param('bqId') bqId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.removeQuestion(
      boardId,
      bqId,
      correlationId,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  // ---------------------------------------------------------------------------
  // Global board endpoints
  // ---------------------------------------------------------------------------

  @Get('boards/lessons/:lessonId')
  async getBoardByLesson(
    @Param('lessonId') lessonId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.boardService.getBoardByLesson(
      lessonId,
      undefined,
      user.userId ?? user.sub,
    );
  }

  @Post('boards/:boardId/questions/:bqId/responses')
  async submitResponse(
    @Param('bqId') bqId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SubmitResponseDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.boardService.submitResponse(bqId, user.userId ?? user.sub, dto, correlationId);
  }

  @Get('boards/:boardId/questions/:bqId/responses')
  async listResponses(@Param('bqId') bqId: string) {
    return this.boardService.listResponses(bqId);
  }

  @Get('boards/:boardId/questions/:bqId/responses/me')
  async getMyResponse(
    @Param('bqId') bqId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.boardService.getResponse(bqId, user.userId ?? user.sub);
  }

  @Post('boards/:boardId/questions/:bqId/responses/:respId/mark')
  async markResponse(
    @Param('boardId') boardId: string,
    @Param('respId') respId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: MarkResponseDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.boardService.markResponse(
      respId,
      user.userId ?? user.sub,
      dto,
      correlationId,
      boardId,
    );
  }

  @Post('boards/:boardId/upload-url')
  async getUploadUrl(
    @Param('boardId') boardId: string,
    @Body() dto: GetUploadUrlDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.boardService.getUploadUrl(boardId, dto, {
      userId: user.userId ?? user.sub,
      requiredPermissions: [OrganizationPermission.LESSONS_MANAGE],
    });
  }

  @Patch('boards/:boardId/canvas')
  async saveCanvasState(
    @Param('boardId') boardId: string,
    @Body() dto: SaveCanvasStateDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.boardService.saveCanvasState(boardId, dto, {
      userId: user.userId ?? user.sub,
      requiredPermissions: [OrganizationPermission.LESSONS_MANAGE],
    });
  }

  @Patch('organizations/:organizationId/boards/:boardId/canvas')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async saveOrgCanvasState(
    @Param('organizationId') organizationId: string,
    @Param('boardId') boardId: string,
    @Body() dto: SaveCanvasStateDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.boardService.saveCanvasState(
      boardId,
      dto,
      this.orgBoardActor(organizationId, user, auth),
    );
  }

  @Post('boards/:boardId/attendance/join')
  async recordAttendanceJoin(
    @Param('boardId') boardId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? user.sub;
    const rawType = String(user.userType ?? '').toLowerCase();
    const role: 'teacher' | 'student' =
      rawType === 'student' || rawType === 'parent' ? 'student' : 'teacher';
    return this.boardService.recordAttendanceJoin(boardId, { userId, role });
  }

  @Post('boards/:boardId/code-session')
  async issueCodeSession(
    @Param('boardId') boardId: string,
    @Body() body: { workspaceKey?: string },
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? user.sub;
    const rawType = String(user.userType ?? '').toLowerCase();
    const role: 'teacher' | 'student' =
      rawType === 'student' || rawType === 'parent' ? 'student' : 'teacher';
    return this.boardService.issueCodeSession(
      boardId,
      { userId, role },
      body?.workspaceKey || 'shared',
    );
  }

  @Post('boards/:boardId/livekit/token')
  async issueLiveKitToken(
    @Param('boardId') boardId: string,
    @Body() body: { displayName?: string },
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? user.sub;
    const rawType = String(user.userType ?? '').toLowerCase();
    const role: 'teacher' | 'student' =
      rawType === 'student' || rawType === 'parent' ? 'student' : 'teacher';
    const displayName =
      body?.displayName?.trim() ||
      user.email ||
      `User ${String(userId).slice(0, 6)}`;
    return this.boardService.issueLiveKitToken(boardId, {
      userId,
      displayName,
      role,
    });
  }

  @Post('boards/:boardId/livekit/mute')
  async muteLiveKitParticipant(
    @Param('boardId') boardId: string,
    @Body()
    body: { targetIdentity: string; trackSid: string; muted?: boolean },
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.boardService.muteLiveKitParticipant(
      boardId,
      {
        targetIdentity: body.targetIdentity,
        trackSid: body.trackSid,
        muted: body.muted !== false,
      },
      {
        userId: user.userId ?? user.sub,
        requiredPermissions: [OrganizationPermission.LESSONS_MANAGE],
      },
    );
  }
}
