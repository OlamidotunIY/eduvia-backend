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
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';
import { OrgBillingAccountDto, SubscriptionPlanDto } from '../../application/queries';
import { BillingService } from '../services/billing.service';
import {
  AddPlanDiscountDto,
  AiTokenCheckoutIntentResponseDto,
  BillingInvoiceDto,
  BillingPortalSessionResponseDto,
  ChangePlatformSubscriptionPlanDto,
  ConfirmPaymentMethodDto,
  ConnectAccountSessionResponseDto,
  ConnectAccountStatusDto,
  ConnectPayPalDto,
  ConnectStripeDto,
  CreateAiTokenCheckoutIntentDto,
  CreateBillingPortalSessionDto,
  CreatePlatformSubscriptionIntentDto,
  CreateSetupIntentResponseDto,
  CreateSubscriptionPlanDto,
  CreateSubscriptionPlanResponseDto,
  DirectInviteLinkResponseDto,
  IssueRefundDto,
  OrgPayoutRecordDto,
  PaymentMethodsListResponseDto,
  PaymentTransactionDto,
  PlatformPlanCatalogResponseDto,
  PlatformSubscriptionActionResponseDto,
  PlatformSubscriptionIntentResponseDto,
  PurchaseAiTokenPackDto,
  RefundRecordDto,
  SavedPaymentMethodDto,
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

  @Post('billing/platform-subscription/checkout-intent')
  @ApiCreatedResponse({ type: PlatformSubscriptionIntentResponseDto })
  async createPlatformSubscriptionCheckoutIntent(
    @Param('orgId') orgId: string,
    @Body() dto: CreatePlatformSubscriptionIntentDto,
  ): Promise<PlatformSubscriptionIntentResponseDto> {
    return this.billingService.createPlatformSubscriptionCheckoutIntent(orgId, dto);
  }

  @Post('billing/platform-subscription/change-plan')
  @ApiOkResponse({ type: PlatformSubscriptionActionResponseDto })
  async changePlatformSubscriptionPlan(
    @Param('orgId') orgId: string,
    @Body() dto: ChangePlatformSubscriptionPlanDto,
  ): Promise<PlatformSubscriptionActionResponseDto> {
    return this.billingService.changePlatformSubscriptionPlan(orgId, dto);
  }

  @Post('billing/platform-subscription/confirm')
  async confirmPlatformSubscription(
    @Param('orgId') orgId: string,
  ): Promise<{ activated: boolean; planTier?: string }> {
    return this.billingService.reconcilePendingPlatformSubscription(orgId);
  }

  @Post('billing/platform-subscription/cancel')
  @ApiOkResponse({ type: PlatformSubscriptionActionResponseDto })
  async cancelPlatformSubscription(
    @Param('orgId') orgId: string,
  ): Promise<PlatformSubscriptionActionResponseDto> {
    return this.billingService.setPlatformSubscriptionCancelAtPeriodEnd(orgId, true);
  }

  @Post('billing/platform-subscription/resume')
  @ApiOkResponse({ type: PlatformSubscriptionActionResponseDto })
  async resumePlatformSubscription(
    @Param('orgId') orgId: string,
  ): Promise<PlatformSubscriptionActionResponseDto> {
    return this.billingService.setPlatformSubscriptionCancelAtPeriodEnd(orgId, false);
  }

  @Post('billing/portal-session')
  @ApiCreatedResponse({ type: BillingPortalSessionResponseDto })
  async createBillingPortalSession(
    @Param('orgId') orgId: string,
    @Body() dto: CreateBillingPortalSessionDto,
  ): Promise<BillingPortalSessionResponseDto> {
    return this.billingService.createBillingPortalSession(orgId, dto.returnUrl);
  }

  @Post('billing/ai-tokens/checkout-intent')
  @ApiCreatedResponse({ type: AiTokenCheckoutIntentResponseDto })
  async createAiTokenCheckoutIntent(
    @Param('orgId') orgId: string,
    @Body() dto: CreateAiTokenCheckoutIntentDto,
  ): Promise<AiTokenCheckoutIntentResponseDto> {
    return this.billingService.createAiTokenCheckoutIntent(
      orgId,
      dto.packId,
      dto.paymentMethodId,
    );
  }

  @Get('billing/payment-methods')
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async listOrgPaymentMethods(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.listOrgPaymentMethods(orgId, user.userId);
  }

  @Post('billing/payment-methods/setup-intent')
  @ApiCreatedResponse({ type: CreateSetupIntentResponseDto })
  async createOrgSetupIntent(
    @Param('orgId') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<CreateSetupIntentResponseDto> {
    return this.billingService.createOrgSetupIntent(orgId, user.userId);
  }

  @Post('billing/payment-methods/:paymentMethodId/confirm')
  @ApiOkResponse({ type: SavedPaymentMethodDto })
  async confirmOrgPaymentMethod(
    @Param('orgId') orgId: string,
    @Param('paymentMethodId') paymentMethodId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto?: ConfirmPaymentMethodDto,
  ): Promise<SavedPaymentMethodDto> {
    return this.billingService.confirmOrgPaymentMethod(
      orgId,
      user.userId,
      paymentMethodId,
      dto?.setDefault ?? true,
    );
  }

  @Post('billing/payment-methods/:paymentMethodId/default')
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async setOrgDefaultPaymentMethod(
    @Param('orgId') orgId: string,
    @Param('paymentMethodId') paymentMethodId: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.setDefaultOrgPaymentMethod(
      orgId,
      user.userId,
      paymentMethodId,
    );
  }

  @Delete('billing/payment-methods/:paymentMethodId')
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async detachOrgPaymentMethod(
    @Param('orgId') orgId: string,
    @Param('paymentMethodId') paymentMethodId: string,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.detachOrgPaymentMethod(
      orgId,
      user.userId,
      paymentMethodId,
    );
  }

  @Get('billing/invoices')
  @ApiOkResponse({ type: BillingInvoiceDto, isArray: true })
  async listOrgInvoices(
    @Param('orgId') orgId: string,
  ): Promise<BillingInvoiceDto[]> {
    return this.billingService.listOrgInvoices(orgId);
  }

  @Post('billing/transactions/:txId/refund')
  @ApiCreatedResponse({ type: RefundRecordDto })
  async issueTransactionRefund(
    @Param('orgId') orgId: string,
    @Param('txId') txId: string,
    @Body() dto: IssueRefundDto,
  ): Promise<RefundRecordDto> {
    return this.billingService.issueOrgTransactionRefund(orgId, txId, dto);
  }

  @Post('billing/direct-invite-link')
  @ApiCreatedResponse({ type: DirectInviteLinkResponseDto })
  async createDirectInviteLink(
    @Param('orgId') orgId: string,
  ): Promise<DirectInviteLinkResponseDto> {
    return this.billingService.createDirectInviteLink(orgId);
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
