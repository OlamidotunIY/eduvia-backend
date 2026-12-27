import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  OrganizationPermissionGuard,
  RequireAnyOrganizationPermissions,
  RequireOrganizationPermissions,
  UserContext,
} from '@modules/shared';
import { OrganizationPermission } from '../../../org/domain';
import {
  EnrollmentRefundRequestStatus,
  OrgPayoutRequestStatus,
} from '@generated/prisma/client';
import { OrgPayoutsService } from '../services/org-payouts.service';
import {
  CreateEnrollmentRefundRequestDto,
  EnrollmentRefundRequestDto,
  MarkPayoutRequestPaidDto,
  OrgPayoutProfileDto,
  OrgPayoutRequestDto,
  OrgWalletSummaryDto,
  RejectPayoutRequestDto,
  RequestOrgPayoutDto,
  ResolveEnrollmentRefundRequestDto,
  UpsertOrgPayoutProfileDto,
} from '../dto';

@ApiTags('Billing & Payouts')
@Controller()
@UseGuards(AuthGuard)
export class OrgPayoutsController {
  constructor(private readonly orgPayoutsService: OrgPayoutsService) {}

  @Get('orgs/:orgId/billing/payout-profile')
  @UseGuards(OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.BILLING_READ,
    OrganizationPermission.BILLING_MANAGE,
  )
  @ApiOkResponse({ type: OrgPayoutProfileDto })
  async getOrgPayoutProfile(
    @Param('orgId') orgId: string,
  ): Promise<OrgPayoutProfileDto> {
    return this.orgPayoutsService.getOrgPayoutProfile(orgId);
  }

  @Put('orgs/:orgId/billing/payout-profile')
  @UseGuards(OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.BILLING_MANAGE)
  @ApiOkResponse({ type: OrgPayoutProfileDto })
  async upsertOrgPayoutProfile(
    @Param('orgId') orgId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: UpsertOrgPayoutProfileDto,
  ): Promise<OrgPayoutProfileDto> {
    return this.orgPayoutsService.upsertOrgPayoutProfile(orgId, user.userId, dto);
  }

  @Get('orgs/:orgId/billing/wallet')
  @UseGuards(OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.BILLING_READ,
    OrganizationPermission.BILLING_MANAGE,
  )
  @ApiOkResponse({ type: OrgWalletSummaryDto })
  async getOrgWalletSummary(
    @Param('orgId') orgId: string,
  ): Promise<OrgWalletSummaryDto> {
    return this.orgPayoutsService.getOrgWalletSummary(orgId);
  }

  @Post('orgs/:orgId/billing/payout-requests')
  @UseGuards(OrganizationPermissionGuard)
  @RequireOrganizationPermissions(OrganizationPermission.BILLING_MANAGE)
  @ApiCreatedResponse({ type: OrgPayoutRequestDto })
  async requestOrgPayout(
    @Param('orgId') orgId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: RequestOrgPayoutDto,
  ): Promise<OrgPayoutRequestDto> {
    return this.orgPayoutsService.requestOrgPayout(orgId, user.userId, dto);
  }

  @Get('orgs/:orgId/billing/refund-requests')
  @UseGuards(OrganizationPermissionGuard)
  @RequireAnyOrganizationPermissions(
    OrganizationPermission.BILLING_READ,
    OrganizationPermission.BILLING_MANAGE,
  )
  @ApiOkResponse({ type: EnrollmentRefundRequestDto, isArray: true })
  async listOrgRefundRequests(
    @Param('orgId') orgId: string,
  ): Promise<EnrollmentRefundRequestDto[]> {
    return this.orgPayoutsService.listOrgRefundRequests(orgId);
  }

  // -------------------------------------------------------------------------
  // Parent Missed-Lesson Refunds & Mid-Enrollment Cancellations
  // -------------------------------------------------------------------------

  @Post('billing/subscriptions/:subscriptionId/refund-requests')
  @ApiCreatedResponse({ type: EnrollmentRefundRequestDto })
  async createEnrollmentRefundRequest(
    @Param('subscriptionId') subscriptionId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: CreateEnrollmentRefundRequestDto,
  ): Promise<EnrollmentRefundRequestDto> {
    return this.orgPayoutsService.createEnrollmentRefundRequest(
      user.userId,
      subscriptionId,
      dto,
    );
  }

  @Get('billing/refund-requests')
  @ApiOkResponse({ type: EnrollmentRefundRequestDto, isArray: true })
  async listParentRefundRequests(
    @CurrentUser() user: UserContext,
  ): Promise<EnrollmentRefundRequestDto[]> {
    return this.orgPayoutsService.listParentRefundRequests(user.userId);
  }

  private assertPlatformAdmin(user: UserContext): void {
    const isAdmin =
      Boolean((user as { isPlatformAdmin?: boolean }).isPlatformAdmin) ||
      user.role === 'platform_admin' ||
      user.role === 'super_admin';
    if (!isAdmin) {
      throw new ForbiddenException('Platform admin access is required.');
    }
  }

  // -------------------------------------------------------------------------
  // Platform Admin Payout Disbursement & Refund Dispute Resolution
  // -------------------------------------------------------------------------

  @Get('platform-admin/billing/payout-requests')
  @ApiOkResponse({ type: OrgPayoutRequestDto, isArray: true })
  async listPlatformPayoutRequests(
    @CurrentUser() user: UserContext,
    @Query('status') status?: OrgPayoutRequestStatus,
  ): Promise<OrgPayoutRequestDto[]> {
    this.assertPlatformAdmin(user);
    return this.orgPayoutsService.listPlatformPayoutRequests(status);
  }

  @Post('platform-admin/billing/payout-requests/:id/mark-paid')
  @ApiOkResponse({ type: OrgPayoutRequestDto })
  async markPayoutRequestPaid(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: MarkPayoutRequestPaidDto,
  ): Promise<OrgPayoutRequestDto> {
    this.assertPlatformAdmin(user);
    return this.orgPayoutsService.markPayoutRequestPaid(id, user.userId, dto);
  }

  @Post('platform-admin/billing/payout-requests/:id/reject')
  @ApiOkResponse({ type: OrgPayoutRequestDto })
  async rejectPayoutRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: RejectPayoutRequestDto,
  ): Promise<OrgPayoutRequestDto> {
    this.assertPlatformAdmin(user);
    return this.orgPayoutsService.rejectPayoutRequest(id, user.userId, dto);
  }

  @Get('platform-admin/billing/refund-requests')
  @ApiOkResponse({ type: EnrollmentRefundRequestDto, isArray: true })
  async listPlatformRefundRequests(
    @CurrentUser() user: UserContext,
    @Query('status') status?: EnrollmentRefundRequestStatus,
  ): Promise<EnrollmentRefundRequestDto[]> {
    this.assertPlatformAdmin(user);
    return this.orgPayoutsService.listPlatformRefundRequests(status);
  }

  @Post('platform-admin/billing/refund-requests/:id/resolve')
  @ApiOkResponse({ type: EnrollmentRefundRequestDto })
  async resolveEnrollmentRefundRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: ResolveEnrollmentRefundRequestDto,
  ): Promise<EnrollmentRefundRequestDto> {
    this.assertPlatformAdmin(user);
    return this.orgPayoutsService.resolveEnrollmentRefundRequest(
      id,
      user.userId,
      dto,
    );
  }
}
