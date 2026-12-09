import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Inject,
  Optional,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  CorrelationId,
  CurrentUser,
  IOrganizationAuthorizationQueryPort,
  OrganizationPermissionGuard,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
} from '@modules/shared';
import { AssessmentService } from '../services/assessment.service';
import { ApplyMasteryOverrideDto } from '../dto';
import { OrganizationPermission } from '../../../org/domain';

@Controller('students/:studentId/mastery')
@UseGuards(AuthGuard, OrganizationPermissionGuard)
export class MasteryController {
  constructor(
    private readonly assessmentService: AssessmentService,
    @Optional()
    @Inject(IOrganizationAuthorizationQueryPort)
    private readonly orgAuthQueryPort?: IOrganizationAuthorizationQueryPort,
  ) {}

  @Get()
  async getStudentMastery(
    @Param('studentId') studentId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
    @Headers('x-organization-id') headerOrgId?: string,
    @Query('curriculumNodeId') curriculumNodeId?: string,
  ) {
    const effectiveOrgId = orgId ?? headerOrgId;
    if (user?.userId !== studentId) {
      if (!effectiveOrgId) {
        throw new ForbiddenException(
          'Organization context is required to view student mastery',
        );
      }
      const auth = await this.orgAuthQueryPort?.getEffectiveAuthorization(
        effectiveOrgId,
        user.userId,
      );
      if (
        !auth?.isActive ||
        !auth.permissions.includes(OrganizationPermission.PROGRESS_READ)
      ) {
        throw new ForbiddenException(
          'You do not have permission to view this student mastery',
        );
      }
    }

    return this.assessmentService.getStudentMastery(
      studentId,
      effectiveOrgId,
      curriculumNodeId,
    );
  }

  @Post(':nodeId/override')
  @RequireOrganizationPermissions(OrganizationPermission.ASSESSMENTS_MARK)
  async applyMasteryOverride(
    @Param('studentId') studentId: string,
    @Param('nodeId') nodeId: string,
    @Query('orgId') orgId: string | undefined,
    @Headers('x-organization-id') headerOrgId: string | undefined,
    @Body() dto: ApplyMasteryOverrideDto,
    @CorrelationId() correlationId: string,
  ) {
    const effectiveOrgId = orgId ?? headerOrgId;
    if (!effectiveOrgId) {
      throw new ForbiddenException('Organization context is required');
    }
    return this.assessmentService.applyMasteryOverride(
      studentId,
      nodeId,
      effectiveOrgId,
      dto,
      correlationId,
    );
  }
}
