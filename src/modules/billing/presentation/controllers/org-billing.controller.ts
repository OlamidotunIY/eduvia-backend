import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { AuthGuard } from '@modules/shared';
import { OrgBillingAccountDto, SubscriptionPlanDto } from '../../application/queries';
import { BillingService } from '../services/billing.service';
import {
  AddPlanDiscountDto,
  ConnectAccountSessionResponseDto,
  ConnectAccountStatusDto,
  ConnectPayPalDto,
  ConnectStripeDto,
  CreateSubscriptionPlanDto,
  CreateSubscriptionPlanResponseDto,
  OrgPayoutRecordDto,
  PaymentTransactionDto,
  PlatformPlanCatalogResponseDto,
  PurchaseAiTokenPackDto,
  SetupOrgBillingDto,
  UpdateSubscriptionPlanDto,
  UpgradeOrgTierDto,
} from '../dto';

@Controller('orgs/:orgId')
@UseGuards(AuthGuard)
export class OrgBillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('billing/plans')
  @ApiOkResponse({ type: PlatformPlanCatalogResponseDto })
  async getPlanCatalog(): Promise<PlatformPlanCatalogResponseDto> {
    return this.billingService.getPlanCatalog();
  }

  @Get('billing/ai-quota')
  async getOrgAiQuota(@Param('orgId') orgId: string) {
    return this.billingService.getOrgAiQuota(orgId);
  }

  @Post('billing/ai-tokens/top-up')
  async purchaseAiTokenPack(
    @Param('orgId') orgId: string,
    @Body() dto: PurchaseAiTokenPackDto,
  ) {
    return this.billingService.purchaseAiTokenPack(orgId, dto);
  }

  @Post('billing/setup')
  async setupOrgBilling(
    @Param('orgId') orgId: string,
    @Body() dto: SetupOrgBillingDto,
  ) {
    return this.billingService.setupOrgBilling(orgId, dto);
  }

  @Get('billing')
  @ApiOkResponse({ type: OrgBillingAccountDto })
  async getOrgBilling(@Param('orgId') orgId: string): Promise<OrgBillingAccountDto> {
    return this.billingService.getOrgBillingAccount(orgId);
  }

  @Get('billing/connect/status')
  @ApiOkResponse({ type: ConnectAccountStatusDto })
  async getConnectStatus(
    @Param('orgId') orgId: string,
  ): Promise<ConnectAccountStatusDto> {
    return this.billingService.getConnectStatus(orgId);
  }

  @Post('billing/connect/account-session')
  @ApiCreatedResponse({ type: ConnectAccountSessionResponseDto })
  async createConnectAccountSession(
    @Param('orgId') orgId: string,
  ): Promise<ConnectAccountSessionResponseDto> {
    return this.billingService.createConnectAccountSession(orgId);
  }

  @Get('billing/payouts')
  @ApiOkResponse({ type: OrgPayoutRecordDto, isArray: true })
  async listOrgPayouts(
    @Param('orgId') orgId: string,
  ): Promise<OrgPayoutRecordDto[]> {
    return this.billingService.listOrgPayouts(orgId);
  }

  @Get('billing/transactions')
  @ApiOkResponse({ type: PaymentTransactionDto, isArray: true })
  async listOrgTransactions(
    @Param('orgId') orgId: string,
  ): Promise<PaymentTransactionDto[]> {
    return this.billingService.listOrgTransactions(orgId);
  }

  @Post('billing/stripe/connect')
  async connectStripe(
    @Param('orgId') orgId: string,
    @Body() dto: ConnectStripeDto,
  ) {
    return this.billingService.connectStripe(orgId, dto);
  }

  @Post('billing/paypal/connect')
  async connectPayPal(
    @Param('orgId') orgId: string,
    @Body() dto: ConnectPayPalDto,
  ) {
    return this.billingService.connectPayPal(orgId, dto);
  }

  @Post('billing/upgrade')
  async upgradeOrgTier(
    @Param('orgId') orgId: string,
    @Body() dto: UpgradeOrgTierDto,
  ) {
    return this.billingService.upgradeOrgTier(orgId, dto);
  }

  @Get('subscription-plans')
  @ApiOkResponse({ type: SubscriptionPlanDto, isArray: true })
  async listSubscriptionPlans(
    @Param('orgId') orgId: string,
    @Query('activeOnly') activeOnly?: string,
  ): Promise<SubscriptionPlanDto[]> {
    return this.billingService.listOrgSubscriptionPlans(orgId, activeOnly === 'true');
  }

  @Post('subscription-plans')
  @ApiCreatedResponse({ type: CreateSubscriptionPlanResponseDto })
  async createSubscriptionPlan(
    @Param('orgId') orgId: string,
    @Body() dto: CreateSubscriptionPlanDto,
  ): Promise<CreateSubscriptionPlanResponseDto> {
    return this.billingService.createSubscriptionPlan(orgId, dto);
  }

  @Patch('subscription-plans/:planId')
  async updateSubscriptionPlan(
    @Param('orgId') orgId: string,
    @Param('planId') planId: string,
    @Body() dto: UpdateSubscriptionPlanDto,
  ): Promise<{ success: boolean }> {
    return this.billingService.updateSubscriptionPlan(orgId, planId, dto);
  }

  @Post('subscription-plans/:planId/deactivate')
  async deactivateSubscriptionPlan(
    @Param('orgId') orgId: string,
    @Param('planId') planId: string,
  ) {
    return this.billingService.deactivateSubscriptionPlan(orgId, planId);
  }

  @Post('subscription-plans/:planId/discounts')
  async addPlanDiscount(
    @Param('orgId') orgId: string,
    @Param('planId') planId: string,
    @Body() dto: AddPlanDiscountDto,
  ) {
    return this.billingService.addPlanDiscount(orgId, planId, dto);
  }
}
