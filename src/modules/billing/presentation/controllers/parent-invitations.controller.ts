import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  OrganizationPermissionGuard,
  RequireAnyOrganizationPermissions,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
} from '@modules/shared';
import { OrganizationPermission } from '../../../org/domain';
import {
  CompleteParentInvitationDto,
  CreateParentInvitationDto,
  ParentInvitationBatchCheckoutDto,
  ParentInvitationBatchCompleteDto,
  ParentInvitationCheckoutIntentDto,
} from '../dto';
import { ParentInvitationsService } from '../services/parent-invitations.service';

@ApiTags('Parent Enrollment Invitations')
@Controller()
export class ParentInvitationsController {
  constructor(
    private readonly parentInvitationsService: ParentInvitationsService,
  ) {}

  @Get('orgs/:orgId/parents')
  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.PARENTS_READ,
    OrganizationPermission.PARENTS_MANAGE,
  )
  @ApiOperation({
    summary: 'List all parents enrolled with this organization and their children',
  })
  async listOrgParents(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.parentInvitationsService.listOrgParents(orgId, user.userId);
  }

  @Post('orgs/:orgId/parent-invitations')
  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.PARENTS_MANAGE)
  @ApiOperation({
    summary: 'Create and email a direct enrollment invitation to a parent',
  })
  async createInvitation(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateParentInvitationDto,
  ) {
    return this.parentInvitationsService.createInvitation(
      orgId,
      user.userId,
      dto,
    );
  }

  @Get('orgs/:orgId/parent-invitations')
  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.PARENTS_READ,
    OrganizationPermission.PARENTS_MANAGE,
  )
  @ApiOperation({
    summary: 'List parent enrollment invitations for an organization',
  })
  async listOrgInvitations(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Query('status') status?: string,
    @Query('classroomId') classroomId?: string,
  ) {
    return this.parentInvitationsService.listOrgInvitations(
      orgId,
      user.userId,
      { status, classroomId },
    );
  }

  @Post('orgs/:orgId/parent-invitations/:invitationId/resend')
  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.PARENTS_MANAGE)
  @ApiOperation({
    summary: 'Rotate token, extend expiry, and resend a parent invitation email',
  })
  async resendInvitation(
    @Param('orgId') orgId: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.parentInvitationsService.resendInvitation(
      orgId,
      invitationId,
      user.userId,
    );
  }

  @Post('orgs/:orgId/parent-invitations/:invitationId/revoke')
  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.PARENTS_MANAGE)
  @ApiOperation({ summary: 'Revoke a pending parent enrollment invitation' })
  async revokeInvitation(
    @Param('orgId') orgId: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.parentInvitationsService.revokeInvitation(
      orgId,
      invitationId,
      user.userId,
    );
  }

  @Get('public/parent-invitations/:token')
  @ApiOperation({
    summary: 'Public preview of a parent enrollment invitation by token',
  })
  async getPublicPreview(@Param('token') token: string) {
    return this.parentInvitationsService.getPublicPreview(token);
  }

  @Post('parent-invitations/:token/checkout-intent')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary: 'Create a Stripe tuition checkout intent for a paid parent invitation',
  })
  async createCheckoutIntent(
    @Param('token') token: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ParentInvitationCheckoutIntentDto,
  ) {
    return this.parentInvitationsService.createCheckoutIntent(
      token,
      user.userId,
      dto,
    );
  }

  @Post('parent-invitations/:token/complete')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary:
      'Complete a parent enrollment invitation, activating tuition and auto-enrolling the child in the assigned classroom',
  })
  async completeInvitation(
    @Param('token') token: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CompleteParentInvitationDto,
  ) {
    return this.parentInvitationsService.completeInvitation(
      token,
      user.userId,
      dto,
    );
  }

  @Post('parent-invitations/:token/batch-checkout')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary:
      'Create tuition checkouts for one or more children under distinct plans for a parent invitation',
  })
  async batchCheckout(
    @Param('token') token: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ParentInvitationBatchCheckoutDto,
  ) {
    return this.parentInvitationsService.createBatchCheckout(
      token,
      user.userId,
      dto,
    );
  }

  @Post('parent-invitations/:token/complete-batch')
  @UseGuards(AuthGuard)
  @ApiOperation({
    summary:
      'Finalize multi-child parent invitation acceptance and auto-enroll all selected children',
  })
  async completeBatchInvitation(
    @Param('token') token: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ParentInvitationBatchCompleteDto,
  ) {
    return this.parentInvitationsService.completeBatchInvitation(
      token,
      user.userId,
      dto,
    );
  }

  @Post('parent-invitations/:token/decline')
  @ApiOperation({
    summary: 'Decline a pending parent enrollment invitation by token',
  })
  async declineInvitation(@Param('token') token: string) {
    return this.parentInvitationsService.declineInvitation(token);
  }
}
