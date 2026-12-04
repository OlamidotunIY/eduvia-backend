import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { BillingEventType, IPaymentGatewayPort, PaymentProvider } from '../../domain';
import { BillingService } from '../services/billing.service';
import { StripeWebhookService } from '../services/stripe-webhook.service';

@Controller('webhooks')
export class WebhooksController {
  private readonly logger = new Logger(WebhooksController.name);

  constructor(
    private readonly billingService: BillingService,
    private readonly stripeWebhookService: StripeWebhookService,
    private readonly paymentGateway: IPaymentGatewayPort,
    private readonly configService: ConfigService,
  ) {}

  private verifyStripeEvent(
    req: RawBodyRequest<Request>,
    body: Record<string, unknown>,
    signature: string | undefined,
    secretKeyName: string,
  ): Record<string, unknown> {
    const webhookSecret =
      this.configService.get<string>(secretKeyName)?.trim() ||
      this.configService.get<string>('STRIPE_WEBHOOK_SECRET')?.trim();

    if (webhookSecret) {
      if (!signature) {
        throw new BadRequestException('Missing stripe-signature header.');
      }
      const rawBody = req.rawBody;
      if (!rawBody) {
        throw new BadRequestException(
          'Raw request body is unavailable for Stripe signature verification.',
        );
      }
      try {
        return this.paymentGateway.constructWebhookEvent(
          rawBody,
          signature,
          webhookSecret,
        );
      } catch (err) {
        this.logger.warn(
          `Stripe signature verification failed (${secretKeyName}): ${(err as Error).message}`,
        );
        throw new BadRequestException('Invalid Stripe webhook signature.');
      }
    }

    return body;
  }

  @Post('stripe/platform')
  @HttpCode(HttpStatus.OK)
  async handleStripePlatformWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const verifiedEvent = this.verifyStripeEvent(
      req,
      payload,
      signature,
      'STRIPE_WEBHOOK_SECRET_PLATFORM',
    );
    return this.stripeWebhookService.handleVerifiedEvent('platform', verifiedEvent);
  }

  @Post('stripe/connect')
  @HttpCode(HttpStatus.OK)
  async handleStripeConnectWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const verifiedEvent = this.verifyStripeEvent(
      req,
      payload,
      signature,
      'STRIPE_WEBHOOK_SECRET_CONNECT',
    );
    return this.stripeWebhookService.handleVerifiedEvent('connect', verifiedEvent);
  }

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  async handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
    @Headers('stripe-signature') signature?: string,
  ) {
    const verifiedEvent = this.verifyStripeEvent(
      req,
      payload,
      signature,
      'STRIPE_WEBHOOK_SECRET_PLATFORM',
    );
    return this.stripeWebhookService.handleVerifiedEvent('platform', verifiedEvent);
  }

  @Post('paypal')
  @HttpCode(HttpStatus.OK)
  async handlePayPalWebhook(@Body() payload: any) {
    this.logger.log(`Received PayPal webhook: ${payload?.event_type} (${payload?.id})`);

    const eventId = payload?.id;
    const eventType = payload?.event_type;
    const resource = payload?.resource || {};

    let mappedType: BillingEventType | null = null;
    switch (eventType) {
      case 'PAYMENT.SALE.COMPLETED':
        mappedType = BillingEventType.subscription_renewed;
        break;
      case 'PAYMENT.SALE.DENIED':
        mappedType = BillingEventType.payment_failed;
        break;
      case 'BILLING.SUBSCRIPTION.CANCELLED':
        mappedType = BillingEventType.subscription_cancelled;
        break;
      case 'BILLING.SUBSCRIPTION.CREATED':
        mappedType = BillingEventType.subscription_created;
        break;
      default:
        return { received: true };
    }

    const orgId = resource?.custom_id || 'unknown';
    const providerSubscriptionId = resource?.billing_agreement_id || resource?.id;
    const amount = resource?.amount?.total
      ? Math.round(parseFloat(resource.amount.total) * 100)
      : null;
    const currency = resource?.amount?.currency;

    await this.billingService.processWebhook(
      PaymentProvider.paypal,
      eventId,
      mappedType,
      orgId,
      undefined,
      providerSubscriptionId,
      amount,
      currency,
      payload,
    );

    return { received: true };
  }
}
