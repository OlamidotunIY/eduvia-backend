import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  AiQuotaGuard,
  AllowWithoutAiQuota,
  AuthGuard,
  CurrentOrganizationAuthorization,
  CurrentOrganizationId,
  CurrentUser,
  hasOrgWideAcademicManagement,
  OrganizationPermissionGuard,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import { randomUUID } from 'node:crypto';
import { AiService } from '../services/ai.service';
import { EduviaAiClientService } from '../../infrastructure/services/eduvia-ai-client.service';
import {
  GenerateQuestionsRequestDto,
  GenerateNextLessonSuggestionRequestDto,
} from '../dto';
import { AiJobType, AiJobStatus } from '../../domain';
import { OrganizationPermission } from '../../../org/domain';

@ApiTags('AI')
@Controller('ai')
@UseGuards(AuthGuard, OrganizationPermissionGuard, AiQuotaGuard)
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly eduviaAiClient: EduviaAiClientService,
  ) {}

  private requireOrgId(orgId?: string): string {
    if (!orgId) {
      throw new ForbiddenException('Organization context is required');
    }
    return orgId;
  }

  @Post('questions/generate')
  @RequireOrganizationPermissions(
    OrganizationPermission.AI_ASSISTANT_USE,
    OrganizationPermission.QUESTIONS_CREATE,
  )
  async generateQuestions(
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationId() orgId: string | undefined,
    @Body() dto: GenerateQuestionsRequestDto,
  ) {
    const resolvedOrgId = this.requireOrgId(orgId);
    const requestedBy = user.userId || user.sub;
    return this.aiService.generateQuestions(resolvedOrgId, requestedBy, dto);
  }

  @Post('suggestions/next-lesson')
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  async generateNextLessonSuggestion(
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationId() orgId: string | undefined,
    @Body() dto: GenerateNextLessonSuggestionRequestDto,
  ) {
    const resolvedOrgId = this.requireOrgId(orgId);
    const requestedBy = user.userId || user.sub;
    return this.aiService.generateNextLessonSuggestion(
      resolvedOrgId,
      requestedBy,
      dto,
    );
  }

  @Get('jobs/:jobId')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  async getJobById(
    @Param('jobId') jobId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationId() orgId: string | undefined,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    const resolvedOrgId = this.requireOrgId(orgId);
    const actorUserId = user.userId || user.sub;
    return this.aiService.getJobById(
      jobId,
      resolvedOrgId,
      actorUserId,
      !hasOrgWideAcademicManagement(auth),
    );
  }

  @Get('jobs')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  async listJobs(
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationId() orgId: string | undefined,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
    @Query('type') type?: AiJobType,
    @Query('status') status?: AiJobStatus,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    const resolvedOrgId = this.requireOrgId(orgId);
    const actorUserId = user.userId || user.sub;
    return this.aiService.listJobs(resolvedOrgId, {
      type,
      status,
      requestedBy: hasOrgWideAcademicManagement(auth) ? undefined : actorUserId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Post('jobs/:id/cancel')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  async cancelJob(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationId() orgId: string | undefined,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    const resolvedOrgId = this.requireOrgId(orgId);
    const actorUserId = user.userId || user.sub;
    return this.aiService.cancelJob(
      id,
      resolvedOrgId,
      actorUserId,
      !hasOrgWideAcademicManagement(auth),
    );
  }

  @Get('orgs/:orgId/cost-summary')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.ANALYTICS_READ)
  async getOrgCostSummary(@Param('orgId') orgId: string) {
    return this.aiService.getCostSummary(orgId);
  }

  @Post('math/recognize')
  @AllowWithoutAiQuota()
  async recognizeBoardMath(
    @Body()
    body: {
      strokes?: Array<Record<string, unknown>>;
      imageBase64?: string | null;
      hintText?: string | null;
    },
  ) {
    return this.eduviaAiClient.recognizeMath({
      strokes: body.strokes ?? [],
      imageBase64: body.imageBase64 ?? null,
      hintText: body.hintText ?? null,
      correlationId: randomUUID(),
    });
  }

  @Post('math/solve')
  @AllowWithoutAiQuota()
  async solveBoardMath(
    @Body()
    body: {
      expression: string;
      variable?: string;
      operation?:
        | 'solve'
        | 'simplify'
        | 'factor'
        | 'expand'
        | 'differentiate'
        | 'integrate'
        | 'stats';
      displayMode?: 'step_by_step' | 'answer_only';
    },
  ) {
    return this.eduviaAiClient.solveMath({
      expression: body.expression,
      variable: body.variable,
      operation: body.operation,
      displayMode: body.displayMode,
      correlationId: randomUUID(),
    });
  }

  @Post('math/analyze-graph')
  @AllowWithoutAiQuota()
  async analyzeBoardGraph(
    @Body()
    body: {
      expression: string;
      variable?: string;
      xMin?: number;
      xMax?: number;
      yMin?: number;
      yMax?: number;
      tangentAtX?: number | null;
    },
  ) {
    return this.eduviaAiClient.analyzeGraph({
      expression: body.expression,
      variable: body.variable,
      xMin: body.xMin,
      xMax: body.xMax,
      yMin: body.yMin,
      yMax: body.yMax,
      tangentAtX: body.tangentAtX,
      correlationId: randomUUID(),
    });
  }
}
