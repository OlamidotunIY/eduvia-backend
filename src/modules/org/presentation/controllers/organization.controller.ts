import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import {
  AuthGuard,
  CorrelationId,
  CurrentUser,
  OrganizationPermissionGuard,
  RequireAnyOrganizationPermissions,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
} from '@modules/shared';
import {
  ApproveApplicationDTO,
  ChangeMemberRoleDTO,
  CreateOrganizationRoleDTO,
  CreateOrganizationDTO,
  CreateSubjectDTO,
  ReceiveTeacherApplicationDTO,
  RejectApplicationDTO,
  RequestShowcaseUploadUrlDTO,
  SendInvitationDTO,
  ShowcaseUploadUrlResponseDTO,
  TeacherApplicationSettingsDTO,
  UpdateOrganizationDTO,
  UpdateOrganizationSettingsDTO,
  UpdatePolicyDTO,
  OrganizationPolicyResponseDTO,
  OrganizationSettingsResponseDTO,
  UpdateSubjectDTO,
  UpdateOrganizationRoleDTO,
  UpdateTeacherApplicationSettingsDTO,
  OrganizationRoleResponseDTO,
  OrganizationPermissionResponseDTO,
} from '../dto';
import { OrganizationService } from '../services';
import { ApplicationStatus, OrganizationPermission } from '../../domain';
import {
  OrganizationInvitationPreviewDTO,
  OrganizationMemberDTO,
  OrganizationPublicProfileDTO,
  TeacherApplicationDTO,
} from '../../application/queries';

@Controller('organizations')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @UseGuards(AuthGuard)
  @Post()
  async createOrganization(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateOrganizationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.createOrganization(
      dto,
      currentUser.userId,
      correlationId,
    );
  }

  @UseGuards(AuthGuard)
  @Post('active/:organizationId')
  async selectActiveOrganization(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.selectActiveOrganization(
      currentUser.userId,
      organizationId,
      correlationId,
    );
  }

  @Get('invitations/:token')
  @ApiOkResponse({ type: OrganizationInvitationPreviewDTO })
  async getInvitationPreview(
    @Param('token') token: string,
  ): Promise<OrganizationInvitationPreviewDTO> {
    return this.organizationService.getInvitationPreview(token);
  }

  @UseGuards(AuthGuard)
  @Post('invitations/:token/accept')
  async acceptInvitation(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('token') token: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.acceptInvitation(
      token,
      currentUser.userId,
      correlationId,
    );
  }

  @Post('invitations/:token/decline')
  async declineInvitation(@Param('token') token: string) {
    return this.organizationService.declineInvitation(token);
  }

  @Get(':slug')
  @ApiOkResponse({ type: OrganizationPublicProfileDTO })
  async getOrganizationBySlug(@Param('slug') slug: string) {
    return this.organizationService.getOrganizationBySlug(slug);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ORGANIZATION_UPDATE)
  @Patch(':organizationId')
  async updateProfile(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.updateProfile(
      organizationId,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ORGANIZATION_UPDATE)
  @Post(':organizationId/showcase-image/upload-url')
  @ApiOkResponse({ type: ShowcaseUploadUrlResponseDTO })
  async requestShowcaseImageUploadUrl(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: RequestShowcaseUploadUrlDTO,
  ): Promise<ShowcaseUploadUrlResponseDTO> {
    return this.organizationService.requestShowcaseImageUploadUrl(
      organizationId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ORGANIZATION_MARKETPLACE_MANAGE)
  @Post(':organizationId/marketplace/list')
  async listOnMarketplace(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.listOnMarketplace(
      organizationId,
      currentUser.userId,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ORGANIZATION_MARKETPLACE_MANAGE)
  @Delete(':organizationId/marketplace/list')
  async delistFromMarketplace(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.delistFromMarketplace(
      organizationId,
      currentUser.userId,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.ORGANIZATION_POLICY_READ,
    OrganizationPermission.ORGANIZATION_POLICY_UPDATE,
    OrganizationPermission.ORGANIZATION_READ,
  )
  @Get(':organizationId/policy')
  @ApiOkResponse({ type: OrganizationPolicyResponseDTO })
  async getPolicy(
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationPolicyResponseDTO> {
    return this.organizationService.getPolicy(organizationId);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ORGANIZATION_POLICY_UPDATE)
  @Patch(':organizationId/policy')
  @ApiOkResponse({ type: OrganizationPolicyResponseDTO })
  async updatePolicy(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdatePolicyDTO,
    @CorrelationId() correlationId: string,
  ): Promise<OrganizationPolicyResponseDTO> {
    return this.organizationService.updatePolicy(
      organizationId,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.ORGANIZATION_READ,
    OrganizationPermission.ORGANIZATION_UPDATE,
    OrganizationPermission.ORGANIZATION_SCHEDULING_MANAGE,
  )
  @Get(':organizationId/settings')
  @ApiOkResponse({ type: OrganizationSettingsResponseDTO })
  async getSettings(
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationSettingsResponseDTO> {
    return this.organizationService.getSettings(organizationId);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.ORGANIZATION_SCHEDULING_MANAGE,
    OrganizationPermission.ORGANIZATION_UPDATE,
  )
  @Patch(':organizationId/settings')
  @ApiOkResponse({ type: OrganizationSettingsResponseDTO })
  async updateSettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateOrganizationSettingsDTO,
  ): Promise<OrganizationSettingsResponseDTO> {
    return this.organizationService.updateSettings(
      organizationId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.SUBJECTS_READ)
  @Get(':organizationId/subjects')
  async getSubjects(
    @Param('organizationId') organizationId: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.organizationService.getSubjects(
      organizationId,
      activeOnly === 'true',
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.SUBJECTS_CREATE)
  @Post(':organizationId/subjects')
  async createSubject(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateSubjectDTO,
  ) {
    return this.organizationService.createSubject(
      organizationId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.SUBJECTS_UPDATE)
  @Patch(':organizationId/subjects/:subjectId')
  async updateSubject(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('subjectId') subjectId: string,
    @Body() dto: UpdateSubjectDTO,
  ) {
    return this.organizationService.updateSubject(
      organizationId,
      subjectId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.APPLICATIONS_READ)
  @Get(':organizationId/applications/settings')
  @ApiOkResponse({ type: TeacherApplicationSettingsDTO })
  async getApplicationSettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
  ) {
    return this.organizationService.getApplicationSettings(
      organizationId,
      currentUser.userId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.APPLICATIONS_REVIEW)
  @Patch(':organizationId/applications/settings')
  @ApiOkResponse({ type: TeacherApplicationSettingsDTO })
  async updateApplicationSettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateTeacherApplicationSettingsDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.updateApplicationSettings(
      organizationId,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.APPLICATIONS_READ)
  @Get(':organizationId/applications')
  @ApiOkResponse({ type: TeacherApplicationDTO, isArray: true })
  async getApplications(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Query('status') status?: ApplicationStatus,
  ) {
    return this.organizationService.getApplications(
      organizationId,
      currentUser.userId,
      status,
    );
  }

  @UseGuards(AuthGuard)
  @Post(':organizationId/applications')
  async applyToOrganization(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: ReceiveTeacherApplicationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.applyToOrganization(
      organizationId,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.APPLICATIONS_REVIEW)
  @Post(':organizationId/applications/:id/approve')
  async approveApplication(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
    @Body() dto: ApproveApplicationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.approveApplication(
      organizationId,
      id,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.APPLICATIONS_REVIEW)
  @Post(':organizationId/applications/:id/reject')
  async rejectApplication(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('id') id: string,
    @Body() dto: RejectApplicationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.rejectApplication(
      organizationId,
      id,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_INVITE)
  @Post(':organizationId/invitations')
  async sendInvitation(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: SendInvitationDTO,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.sendInvitation(
      organizationId,
      currentUser.userId,
      dto,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_INVITE)
  @Post(':organizationId/invitations/:invitationId/resend')
  async resendInvitation(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('invitationId') invitationId: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.resendInvitation(
      organizationId,
      invitationId,
      currentUser.userId,
      correlationId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_INVITE)
  @Post(':organizationId/invitations/:invitationId/revoke')
  async revokeInvitation(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('invitationId') invitationId: string,
  ) {
    return this.organizationService.revokeInvitation(
      organizationId,
      invitationId,
      currentUser.userId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_READ)
  @ApiOkResponse({ type: OrganizationMemberDTO, isArray: true })
  @Get(':organizationId/members')
  async getMembers(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationMemberDTO[]> {
    return this.organizationService.getMembers(
      organizationId,
      currentUser.userId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.MEMBERS_READ,
    OrganizationPermission.CLASSROOMS_READ,
    OrganizationPermission.PROGRESS_READ,
  )
  @Get(':organizationId/students')
  async getStudents(@Param('organizationId') organizationId: string) {
    return this.organizationService.listOrganizationStudents(organizationId);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ROLES_READ)
  @ApiOkResponse({ type: [OrganizationRoleResponseDTO] })
  @Get(':organizationId/roles')
  async getRoles(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationRoleResponseDTO[]> {
    return this.organizationService.getRoles(organizationId, currentUser.userId);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ROLES_READ)
  @ApiOkResponse({ type: [OrganizationPermissionResponseDTO] })
  @Get(':organizationId/permissions')
  async getPermissions(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
  ): Promise<OrganizationPermissionResponseDTO[]> {
    return this.organizationService.getPermissions(
      organizationId,
      currentUser.userId,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ROLES_MANAGE)
  @Post(':organizationId/roles/provision')
  async provisionRoles(
    @Param('organizationId') organizationId: string,
    @CorrelationId() correlationId: string,
  ) {
    return this.organizationService.provisionRoles(organizationId, correlationId);
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ROLES_MANAGE)
  @Post(':organizationId/roles')
  async createRole(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateOrganizationRoleDTO,
  ) {
    return this.organizationService.createRole(
      organizationId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.ROLES_MANAGE)
  @Patch(':organizationId/roles/:roleId')
  async updateRole(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('roleId') roleId: string,
    @Body() dto: UpdateOrganizationRoleDTO,
  ) {
    return this.organizationService.updateRole(
      organizationId,
      roleId,
      currentUser.userId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_MANAGE)
  @Patch(':organizationId/members/:userId/role')
  async changeMemberRole(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('userId') targetUserId: string,
    @Body() dto: ChangeMemberRoleDTO,
  ) {
    return this.organizationService.changeMemberRole(
      organizationId,
      currentUser.userId,
      targetUserId,
      dto,
    );
  }

  @UseGuards(AuthGuard, OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.MEMBERS_MANAGE)
  @Delete(':organizationId/members/:userId')
  async suspendMember(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('organizationId') organizationId: string,
    @Param('userId') targetUserId: string,
  ) {
    return this.organizationService.suspendMember(
      organizationId,
      currentUser.userId,
      targetUserId,
    );
  }
}
