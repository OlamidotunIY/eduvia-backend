import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import {
  BillingInterval,
  CreatePlanPriceResult,
  IPaymentGatewayPort,
  OneTimePaymentIntentResult,
  RefundResult,
  StripeConnectAccountStatus,
  SubscriptionPaymentIntentResult,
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
          requirement_collection: 'stripe',
          fees: { payer: 'application' },
          losses: { payments: 'stripe' },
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

  public async retrieveSubscription(stripeSubscriptionId: string): Promise<{
    stripeSubscriptionId: string;
    status: string;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    latestInvoiceStatus: string | null;
  }> {
    const stripe = this.requireStripe();
    const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId, {
      expand: ['latest_invoice'],
    });
    const firstItem = sub.items?.data?.[0] as unknown as Record<string, unknown> | undefined;
    const rawSub = sub as unknown as Record<string, unknown>;
    const periodStartTs = Number(
      firstItem?.current_period_start ?? rawSub.current_period_start ?? 0,
    );
    const periodEndTs = Number(
      firstItem?.current_period_end ?? rawSub.current_period_end ?? 0,
    );
    const latestInvoice = sub.latest_invoice as
      | { status?: string | null }
      | string
      | null
      | undefined;
    const latestInvoiceStatus =
      latestInvoice && typeof latestInvoice === 'object'
        ? (latestInvoice.status ?? null)
        : null;

    return {
      stripeSubscriptionId: sub.id,
      status: sub.status,
      currentPeriodStart:
        periodStartTs > 0 ? new Date(periodStartTs * 1000) : null,
      currentPeriodEnd: periodEndTs > 0 ? new Date(periodEndTs * 1000) : null,
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
      latestInvoiceStatus,
    };
  }

  private extractSubscriptionPaymentIntent(
    sub: Stripe.Subscription,
  ): SubscriptionPaymentIntentResult {
    const latestInvoice = sub.latest_invoice as unknown as Record<string, unknown> | null;
    const confirmationSecret = latestInvoice?.confirmation_secret as
      | { client_secret?: string }
      | undefined;
    const paymentIntent = latestInvoice?.payment_intent as
      | { client_secret?: string }
      | undefined;

    const clientSecret =
      confirmationSecret?.client_secret ?? paymentIntent?.client_secret ?? '';

    const firstItem = sub.items?.data?.[0] as unknown as Record<string, unknown> | undefined;
    const periodStartTs =
      Number(firstItem?.current_period_start ?? (sub as unknown as Record<string, unknown>).current_period_start ?? Math.floor(Date.now() / 1000));
    const periodEndTs =
      Number(firstItem?.current_period_end ?? (sub as unknown as Record<string, unknown>).current_period_end ?? periodStartTs + 30 * 86400);

    return {
      stripeSubscriptionId: sub.id,
      clientSecret,
      amountDue: Number(latestInvoice?.amount_due ?? 0),
      currency: String(latestInvoice?.currency ?? sub.currency ?? 'usd').toUpperCase(),
      currentPeriodStart: new Date(periodStartTs * 1000),
      currentPeriodEnd: new Date(periodEndTs * 1000),
    };
  }

  public async createPlatformSubscriptionIntent(params: {
    customerId: string;
    priceId: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SubscriptionPaymentIntentResult> {
    const stripe = this.requireStripe();
    const sub = await stripe.subscriptions.create(
      {
        customer: params.customerId,
        items: [{ price: params.priceId }],
        payment_behavior: 'default_incomplete',
        payment_settings: {
          save_default_payment_method: 'on_subscription',
        },
        metadata: params.metadata,
        expand: ['latest_invoice.confirmation_secret', 'latest_invoice.payment_intent'],
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return this.extractSubscriptionPaymentIntent(sub);
  }

  public async updateSubscriptionPlan(params: {
    stripeSubscriptionId: string;
    newPriceId: string;
    prorationBehavior?: 'always_invoice' | 'create_prorations' | 'none';
  }): Promise<{
    stripeSubscriptionId: string;
    status: string;
    currentPeriodEnd: Date | null;
  }> {
    const stripe = this.requireStripe();
    const existing = await stripe.subscriptions.retrieve(params.stripeSubscriptionId);
    const primaryItem = existing.items.data[0];
    if (!primaryItem) {
      throw new Error(`Stripe subscription ${params.stripeSubscriptionId} has no items.`);
    }

    const updated = await stripe.subscriptions.update(params.stripeSubscriptionId, {
      items: [{ id: primaryItem.id, price: params.newPriceId }],
      proration_behavior: params.prorationBehavior ?? 'always_invoice',
      cancel_at_period_end: false,
    });

    const firstItem = updated.items?.data?.[0] as unknown as Record<string, unknown> | undefined;
    const periodEndTs = Number(
      firstItem?.current_period_end ?? (updated as unknown as Record<string, unknown>).current_period_end ?? 0,
    );

    return {
      stripeSubscriptionId: updated.id,
      status: updated.status,
      currentPeriodEnd: periodEndTs > 0 ? new Date(periodEndTs * 1000) : null,
    };
  }

  public async setSubscriptionCancelAtPeriodEnd(params: {
    stripeSubscriptionId: string;
    cancelAtPeriodEnd: boolean;
  }): Promise<{
    stripeSubscriptionId: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: Date | null;
  }> {
    const stripe = this.requireStripe();
    const updated = await stripe.subscriptions.update(params.stripeSubscriptionId, {
      cancel_at_period_end: params.cancelAtPeriodEnd,
    });

    const firstItem = updated.items?.data?.[0] as unknown as Record<string, unknown> | undefined;
    const periodEndTs = Number(
      firstItem?.current_period_end ?? (updated as unknown as Record<string, unknown>).current_period_end ?? 0,
    );

    return {
      stripeSubscriptionId: updated.id,
      cancelAtPeriodEnd: Boolean(updated.cancel_at_period_end),
      currentPeriodEnd: periodEndTs > 0 ? new Date(periodEndTs * 1000) : null,
    };
  }

  public async createBillingPortalSession(params: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }> {
    const stripe = this.requireStripe();
    const session = await stripe.billingPortal.sessions.create({
      customer: params.customerId,
      return_url: params.returnUrl,
    });
    return { url: session.url };
  }

  public async createOneTimePaymentIntent(params: {
    customerId: string;
    amountMinor: number;
    currency: string;
    description?: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<OneTimePaymentIntentResult> {
    const stripe = this.requireStripe();
    const pi = await stripe.paymentIntents.create(
      {
        customer: params.customerId,
        amount: params.amountMinor,
        currency: params.currency.toLowerCase(),
        description: params.description,
        automatic_payment_methods: { enabled: true },
        metadata: params.metadata,
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return {
      paymentIntentId: pi.id,
      clientSecret: pi.client_secret ?? '',
      amount: pi.amount,
      currency: pi.currency.toUpperCase(),
    };
  }

  public async createTuitionSubscriptionIntent(params: {
    customerId: string;
    connectedAccountId?: string | null;
    applicationFeePercent?: number;
    currency: string;
    interval: BillingInterval;
    basePriceId?: string | null;
    baseProductId?: string | null;
    baseName: string;
    baseAmountMinor: number;
    extraLessonsAmountMinor?: number;
    extraLessonsLabel?: string;
    oneOnOneAmountMinor?: number;
    oneOnOneLabel?: string;
    stripeCouponId?: string | null;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SubscriptionPaymentIntentResult> {
    const stripe = this.requireStripe();
    const recurring = this.mapInterval(params.interval);
    const currencyLower = params.currency.toLowerCase();

    // Ensure we have a valid platform product ID for any inline price_data add-ons
    let productId = params.baseProductId ?? null;
    if (!productId) {
      const product = await stripe.products.create(
        { name: params.baseName, metadata: params.metadata },
        params.idempotencyKey
          ? { idempotencyKey: `${params.idempotencyKey}_prod` }
          : undefined,
      );
      productId = product.id;
    }

    const items: Stripe.SubscriptionCreateParams.Item[] = [];
    if (params.basePriceId) {
      items.push({ price: params.basePriceId, quantity: 1 });
    } else {
      items.push({
        price_data: {
          currency: currencyLower,
          product: productId,
          unit_amount: params.baseAmountMinor,
          recurring,
        },
        quantity: 1,
      });
    }

    if (params.extraLessonsAmountMinor && params.extraLessonsAmountMinor > 0) {
      items.push({
        price_data: {
          currency: currencyLower,
          product: productId,
          unit_amount: params.extraLessonsAmountMinor,
          recurring,
        },
        quantity: 1,
        metadata: {
          lineKind: 'extra_weekly_lessons',
          label: params.extraLessonsLabel ?? 'Extra weekly lessons',
        },
      });
    }

    if (params.oneOnOneAmountMinor && params.oneOnOneAmountMinor > 0) {
      items.push({
        price_data: {
          currency: currencyLower,
          product: productId,
          unit_amount: params.oneOnOneAmountMinor,
          recurring,
        },
        quantity: 1,
        metadata: {
          lineKind: 'one_on_one_upgrade',
          label: params.oneOnOneLabel ?? '1-on-1 private instruction upgrade',
        },
      });
    }

    const createParams: Stripe.SubscriptionCreateParams = {
      customer: params.customerId,
      items,
      payment_behavior: 'default_incomplete',
      payment_settings: {
        save_default_payment_method: 'on_subscription',
      },
      metadata: params.metadata,
      expand: ['latest_invoice.confirmation_secret', 'latest_invoice.payment_intent'],
    };

    if (params.connectedAccountId) {
      createParams.transfer_data = {
        destination: params.connectedAccountId,
      };
      if (params.applicationFeePercent && params.applicationFeePercent > 0) {
        createParams.application_fee_percent = Number(
          params.applicationFeePercent.toFixed(2),
        );
      }
    }

    if (params.stripeCouponId) {
      createParams.discounts = [{ coupon: params.stripeCouponId }];
    }

    const sub = await stripe.subscriptions.create(
      createParams,
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return this.extractSubscriptionPaymentIntent(sub);
  }

  public async issueRefund(params: {
    paymentIntentId: string;
    amountMinor?: number;
    reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
    reverseTransfer?: boolean;
    refundApplicationFee?: boolean;
    idempotencyKey?: string;
  }): Promise<RefundResult> {
    const stripe = this.requireStripe();
    const refund = await stripe.refunds.create(
      {
        payment_intent: params.paymentIntentId,
        amount: params.amountMinor,
        reason: params.reason,
        reverse_transfer: params.reverseTransfer,
        refund_application_fee: params.refundApplicationFee,
      },
      params.idempotencyKey ? { idempotencyKey: params.idempotencyKey } : undefined,
    );

    return {
      stripeRefundId: refund.id,
      amount: refund.amount,
      currency: refund.currency.toUpperCase(),
      status: refund.status ?? 'succeeded',
    };
  }
}
