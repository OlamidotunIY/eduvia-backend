import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthGuard,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';
import { BillingService } from '../services/billing.service';
import {
  ConfirmPaymentMethodDto,
  CreateSetupIntentResponseDto,
  PaymentMethodsListResponseDto,
  SavedPaymentMethodDto,
} from '../dto';

@ApiTags('Billing Payment Methods')
@Controller('billing/payment-methods')
@UseGuards(AuthGuard)
export class PaymentMethodsController {
  constructor(private readonly billingService: BillingService) {}

  @Get('config')
  getStripeConfig() {
    return {
      publishableKey: process.env['STRIPE_PUBLISHABLE_KEY']?.trim() || '',
    };
  }

  @Get()
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async listMyPaymentMethods(
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.listUserPaymentMethods(user.userId);
  }

  @Post('setup-intent')
  @ApiCreatedResponse({ type: CreateSetupIntentResponseDto })
  async createMySetupIntent(
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<CreateSetupIntentResponseDto> {
    return this.billingService.createUserSetupIntent(user.userId);
  }

  @Post(':paymentMethodId/confirm')
  @ApiOkResponse({ type: SavedPaymentMethodDto })
  async confirmMyPaymentMethod(
    @CurrentUser() user: CurrentUserPayload,
    @Param('paymentMethodId') paymentMethodId: string,
    @Body() dto?: ConfirmPaymentMethodDto,
  ): Promise<SavedPaymentMethodDto> {
    return this.billingService.confirmUserPaymentMethod(
      user.userId,
      paymentMethodId,
      dto?.setDefault ?? true,
    );
  }

  @Post(':paymentMethodId/default')
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async setMyDefaultPaymentMethod(
    @CurrentUser() user: CurrentUserPayload,
    @Param('paymentMethodId') paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.setDefaultUserPaymentMethod(
      user.userId,
      paymentMethodId,
    );
  }

  @Delete(':paymentMethodId')
  @ApiOkResponse({ type: PaymentMethodsListResponseDto })
  async deleteMyPaymentMethod(
    @CurrentUser() user: CurrentUserPayload,
    @Param('paymentMethodId') paymentMethodId: string,
  ): Promise<PaymentMethodsListResponseDto> {
    return this.billingService.detachUserPaymentMethod(
      user.userId,
      paymentMethodId,
    );
  }
}
