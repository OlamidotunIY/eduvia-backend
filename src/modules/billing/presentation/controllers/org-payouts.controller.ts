import {
  Body,
  Controller,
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
  PlatformAdminGuard,
  UserContext,
} from '@modules/shared';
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
  @ApiOkResponse({ type: OrgPayoutProfileDto })
  async getOrgPayoutProfile(
    @Param('orgId') orgId: string,
  ): Promise<OrgPayoutProfileDto> {
    return this.orgPayoutsService.getOrgPayoutProfile(orgId);
  }

  @Put('orgs/:orgId/billing/payout-profile')
  @ApiOkResponse({ type: OrgPayoutProfileDto })
  async upsertOrgPayoutProfile(
    @Param('orgId') orgId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: UpsertOrgPayoutProfileDto,
  ): Promise<OrgPayoutProfileDto> {
    return this.orgPayoutsService.upsertOrgPayoutProfile(orgId, user.userId, dto);
  }

  @Get('orgs/:orgId/billing/wallet')
  @ApiOkResponse({ type: OrgWalletSummaryDto })
  async getOrgWalletSummary(
    @Param('orgId') orgId: string,
  ): Promise<OrgWalletSummaryDto> {
    return this.orgPayoutsService.getOrgWalletSummary(orgId);
  }

  @Post('orgs/:orgId/billing/payout-requests')
  @ApiCreatedResponse({ type: OrgPayoutRequestDto })
  async requestOrgPayout(
    @Param('orgId') orgId: string,
    @CurrentUser() user: UserContext,
    @Body() dto: RequestOrgPayoutDto,
  ): Promise<OrgPayoutRequestDto> {
    return this.orgPayoutsService.requestOrgPayout(orgId, user.userId, dto);
  }

  @Get('orgs/:orgId/billing/refund-requests')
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

  // -------------------------------------------------------------------------
  // Platform Admin Payout Disbursement & Refund Dispute Resolution
  // -------------------------------------------------------------------------

  @Get('platform-admin/billing/payout-requests')
  @UseGuards(PlatformAdminGuard)
  @ApiOkResponse({ type: OrgPayoutRequestDto, isArray: true })
  async listPlatformPayoutRequests(
    @Query('status') status?: OrgPayoutRequestStatus,
  ): Promise<OrgPayoutRequestDto[]> {
    return this.orgPayoutsService.listPlatformPayoutRequests(status);
  }

  @Post('platform-admin/billing/payout-requests/:id/mark-paid')
  @UseGuards(PlatformAdminGuard)
  @ApiOkResponse({ type: OrgPayoutRequestDto })
  async markPayoutRequestPaid(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: MarkPayoutRequestPaidDto,
  ): Promise<OrgPayoutRequestDto> {
    return this.orgPayoutsService.markPayoutRequestPaid(id, user.userId, dto);
  }

  @Post('platform-admin/billing/payout-requests/:id/reject')
  @UseGuards(PlatformAdminGuard)
  @ApiOkResponse({ type: OrgPayoutRequestDto })
  async rejectPayoutRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: RejectPayoutRequestDto,
  ): Promise<OrgPayoutRequestDto> {
    return this.orgPayoutsService.rejectPayoutRequest(id, user.userId, dto);
  }

  @Get('platform-admin/billing/refund-requests')
  @UseGuards(PlatformAdminGuard)
  @ApiOkResponse({ type: EnrollmentRefundRequestDto, isArray: true })
  async listPlatformRefundRequests(
    @Query('status') status?: EnrollmentRefundRequestStatus,
  ): Promise<EnrollmentRefundRequestDto[]> {
    return this.orgPayoutsService.listPlatformRefundRequests(status);
  }

  @Post('platform-admin/billing/refund-requests/:id/resolve')
  @UseGuards(PlatformAdminGuard)
  @ApiOkResponse({ type: EnrollmentRefundRequestDto })
  async resolveEnrollmentRefundRequest(
    @Param('id') id: string,
    @CurrentUser() user: UserContext,
    @Body() dto: ResolveEnrollmentRefundRequestDto,
  ): Promise<EnrollmentRefundRequestDto> {
    return this.orgPayoutsService.resolveEnrollmentRefundRequest(
      id,
      user.userId,
      dto,
    );
  }
}
