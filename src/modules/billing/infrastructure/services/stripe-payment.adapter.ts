import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import {
  BillingInterval,
  CreatePlanPriceResult,
  IPaymentGatewayPort,
  StripeConnectAccountStatus,
} from '../../domain';

@Injectable()
export class StripePaymentAdapter implements IPaymentGatewayPort {
  private readonly logger = new Logger(StripePaymentAdapter.name);
  private readonly stripe: Stripe | null;

  constructor(private readonly configService: ConfigService) {
    const secretKey = this.configService.get<string>('STRIPE_SECRET_KEY')?.trim();
    this.stripe = secretKey ? new Stripe(secretKey) : null;
  }

  public isConfigured(): boolean {
    return this.stripe !== null;
  }

  private requireStripe(): Stripe {
    if (!this.stripe) {
      throw new ServiceUnavailableException(
        'Stripe is not configured on this server (STRIPE_SECRET_KEY is missing).',
      );
    }
    return this.stripe;
  }

  private mapInterval(interval: BillingInterval): {
    interval: 'month' | 'year';
    interval_count?: number;
  } {
    switch (interval) {
      case BillingInterval.quarterly:
        return { interval: 'month', interval_count: 3 };
      case BillingInterval.annually:
        return { interval: 'year' };
      case BillingInterval.monthly:
      default:
        return { interval: 'month' };
    }
  }

  private mapAccountStatus(account: Stripe.Account): StripeConnectAccountStatus {
    return {
      accountId: account.id,
      chargesEnabled: Boolean(account.charges_enabled),
      payoutsEnabled: Boolean(account.payouts_enabled),
      detailsSubmitted: Boolean(account.details_submitted),
      requirementsDue: {
        currentlyDue: account.requirements?.currently_due ?? [],
        eventuallyDue: account.requirements?.eventually_due ?? [],
        pastDue: account.requirements?.past_due ?? [],
        disabledReason: account.requirements?.disabled_reason ?? null,
      },
    };
  }

  public async createCustomer(params: {
    email: string;
    name: string;
    orgId?: string;
    userId?: string;
    entityType?: 'organization' | 'parent';
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<string> {
    const stripe = this.requireStripe();
    const metadata: Record<string, string> = {
      ...params.metadata,
    };
    if (params.orgId) metadata.orgId = params.orgId;
    if (params.userId) metadata.userId = params.userId;
    if (params.entityType) metadata.entityType = params.entityType;

    this.logger.log(
      `Creating Stripe customer (${params.entityType ?? 'account'}) for ${params.email}`,
    );

    const customer = await stripe.customers.create(
      {
        email: params.email,
        name: params.name,
        metadata,
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return customer.id;
  }

  public async createConnectedAccount(params: {
    orgId: string;
    email?: string;
    businessName?: string;
    country?: string;
    idempotencyKey?: string;
  }): Promise<StripeConnectAccountStatus> {
    const stripe = this.requireStripe();
    this.logger.log(`Creating Stripe Connect account for org ${params.orgId}`);

    const account = await stripe.accounts.create(
      {
        email: params.email,
        country: params.country ? params.country.toUpperCase() : undefined,
        business_profile: params.businessName
          ? { name: params.businessName }
          : undefined,
        controller: {
          stripe_dashboard: { type: 'none' },
          fees: { payer: 'application' },
          losses: { payments: 'application' },
        },
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: {
          orgId: params.orgId,
        },
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return this.mapAccountStatus(account);
  }

  public async createConnectAccountSession(params: {
    accountId: string;
    components?: {
      accountOnboarding?: boolean;
      payouts?: boolean;
      payments?: boolean;
      notificationBanner?: boolean;
    };
  }): Promise<{ clientSecret: string; accountId: string }> {
    const stripe = this.requireStripe();
    const components = params.components ?? {
      accountOnboarding: true,
      payouts: true,
      payments: true,
      notificationBanner: true,
    };

    const session = await stripe.accountSessions.create({
      account: params.accountId,
      components: {
        ...(components.accountOnboarding ? { account_onboarding: { enabled: true } } : {}),
        ...(components.payouts ? { payouts: { enabled: true } } : {}),
        ...(components.payments ? { payments: { enabled: true } } : {}),
        ...(components.notificationBanner
          ? { notification_banner: { enabled: true } }
          : {}),
      },
    });

    return {
      clientSecret: session.client_secret,
      accountId: params.accountId,
    };
  }

  public async retrieveConnectedAccount(
    accountId: string,
  ): Promise<StripeConnectAccountStatus> {
    const stripe = this.requireStripe();
    const account = await stripe.accounts.retrieve(accountId);
    return this.mapAccountStatus(account);
  }

  public async createConnectAccountLink(params: {
    orgId: string;
    returnUrl: string;
    refreshUrl: string;
  }): Promise<{ accountId: string; onboardingUrl: string }> {
    const stripe = this.requireStripe();
    const status = await this.createConnectedAccount({
      orgId: params.orgId,
      idempotencyKey: `connect_acct_${params.orgId}`,
    });

    const link = await stripe.accountLinks.create({
      account: status.accountId,
      refresh_url: params.refreshUrl,
      return_url: params.returnUrl,
      type: 'account_onboarding',
    });

    return {
      accountId: status.accountId,
      onboardingUrl: link.url,
    };
  }

  public async createPlanPrice(params: {
    name: string;
    amount: number;
    currency: string;
    interval: BillingInterval;
    orgId?: string;
    planId?: string;
    productId?: string;
    idempotencyKey?: string;
  }): Promise<CreatePlanPriceResult> {
    const stripe = this.requireStripe();
    const recurring = this.mapInterval(params.interval);

    const metadata: Record<string, string> = {};
    if (params.orgId) metadata.orgId = params.orgId;
    if (params.planId) metadata.planId = params.planId;

    // IMPORTANT: Always create Prices on the platform account so Destination Charges
    // (transfer_data.destination + application_fee_percent) work without account mismatch.
    let productId = params.productId;
    if (!productId) {
      const product = await stripe.products.create(
        {
          name: params.name,
          metadata,
        },
        params.idempotencyKey
          ? { idempotencyKey: `${params.idempotencyKey}_product` }
          : undefined,
      );
      productId = product.id;
    }

    const price = await stripe.prices.create(
      {
        product: productId,
        unit_amount: params.amount,
        currency: params.currency.toLowerCase(),
        recurring,
        metadata,
      },
      params.idempotencyKey
        ? { idempotencyKey: `${params.idempotencyKey}_price` }
        : undefined,
    );

    return {
      productId,
      priceId: price.id,
    };
  }

  public async createCheckoutSession(params: {
    customerId?: string;
    priceId: string;
    clientReferenceId: string;
    successUrl: string;
    cancelUrl: string;
    connectedAccountId?: string;
    platformFeePercent?: number;
    extraLineItems?: Array<{
      productId: string;
      unitAmount: number;
      currency: string;
      interval: BillingInterval;
      quantity?: number;
    }>;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<{ sessionId: string; checkoutUrl: string }> {
    const stripe = this.requireStripe();
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
      { price: params.priceId, quantity: 1 },
    ];

    for (const extra of params.extraLineItems ?? []) {
      if (extra.unitAmount <= 0) continue;
      lineItems.push({
        quantity: extra.quantity ?? 1,
        price_data: {
          product: extra.productId,
          unit_amount: extra.unitAmount,
          currency: extra.currency.toLowerCase(),
          recurring: this.mapInterval(extra.interval),
        },
      });
    }

    const subscriptionData: Stripe.Checkout.SessionCreateParams.SubscriptionData = {
      metadata: params.metadata,
    };

    if (params.connectedAccountId) {
      subscriptionData.transfer_data = { destination: params.connectedAccountId };
      if (params.platformFeePercent !== undefined && params.platformFeePercent > 0) {
        subscriptionData.application_fee_percent = params.platformFeePercent;
      }
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'subscription',
        customer: params.customerId,
        client_reference_id: params.clientReferenceId,
        line_items: lineItems,
        subscription_data: subscriptionData,
        metadata: params.metadata,
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return {
      sessionId: session.id,
      checkoutUrl: session.url ?? '',
    };
  }

  public constructWebhookEvent(
    rawBody: Buffer | string,
    signature: string,
    webhookSecret: string,
  ): Record<string, unknown> {
    const stripe = this.requireStripe();
    const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    return event as unknown as Record<string, unknown>;
  }

  public async retrieveBalanceTransaction(
    balanceTransactionId: string,
  ): Promise<{ fee: number; net: number; currency: string } | null> {
    if (!this.stripe) return null;
    try {
      const tx = await this.stripe.balanceTransactions.retrieve(balanceTransactionId);
      return {
        fee: tx.fee,
        net: tx.net,
        currency: tx.currency.toUpperCase(),
      };
    } catch (err) {
      this.logger.warn(
        `Unable to retrieve balance transaction ${balanceTransactionId}: ${(err as Error).message}`,
      );
      return null;
    }
  }

  public async cancelSubscription(providerSubscriptionId: string): Promise<void> {
    if (!this.stripe) return;
    await this.stripe.subscriptions.cancel(providerSubscriptionId);
  }

  public async pauseSubscription(providerSubscriptionId: string): Promise<void> {
    if (!this.stripe) return;
    await this.stripe.subscriptions.update(providerSubscriptionId, {
      pause_collection: { behavior: 'void' },
    });
  }

  public async resumeSubscription(providerSubscriptionId: string): Promise<void> {
    if (!this.stripe) return;
    await this.stripe.subscriptions.update(providerSubscriptionId, {
      pause_collection: '',
    });
  }
}
