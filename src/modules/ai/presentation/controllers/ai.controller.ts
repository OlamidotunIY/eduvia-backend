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
import { AiService } from '../services/ai.service';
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
  constructor(private readonly aiService: AiService) {}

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
}
