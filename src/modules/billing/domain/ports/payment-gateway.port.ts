import { BillingInterval } from '../value-objects';

export interface StripeConnectAccountStatus {
  accountId: string;
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
  requirementsDue: {
    currentlyDue: string[];
    eventuallyDue: string[];
    pastDue: string[];
    disabledReason: string | null;
  };
}

export interface CreatePlanPriceResult {
  productId: string;
  priceId: string;
}

export interface SubscriptionPaymentIntentResult {
  stripeSubscriptionId: string;
  clientSecret: string;
  amountDue: number;
  currency: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  paymentStatus?: string;
  requiresAction?: boolean;
}

export interface OneTimePaymentIntentResult {
  paymentIntentId: string;
  clientSecret: string;
  amount: number;
  currency: string;
  paymentStatus?: string;
  requiresAction?: boolean;
}

export interface SetupIntentResult {
  setupIntentId: string;
  clientSecret: string;
  customerId: string;
}

export interface SavedPaymentMethodItem {
  id: string;
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
  funding: string | null;
  country: string | null;
  cardholderName: string | null;
  isDefault: boolean;
}

export interface RefundResult {
  stripeRefundId: string;
  amount: number;
  currency: string;
  status: string;
}

export abstract class IPaymentGatewayPort {
  public abstract isConfigured(): boolean;

  public abstract createCustomer(params: {
    email: string;
    name: string;
    orgId?: string;
    userId?: string;
    entityType?: 'organization' | 'parent';
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<string>;

  public abstract createConnectedAccount(params: {
    orgId: string;
    email?: string;
    businessName?: string;
    country?: string;
    idempotencyKey?: string;
  }): Promise<StripeConnectAccountStatus>;

  public abstract createConnectAccountSession(params: {
    accountId: string;
    components?: {
      accountOnboarding?: boolean;
      payouts?: boolean;
      payments?: boolean;
      notificationBanner?: boolean;
    };
  }): Promise<{ clientSecret: string; accountId: string }>;

  public abstract retrieveConnectedAccount(
    accountId: string,
  ): Promise<StripeConnectAccountStatus>;

  public abstract createConnectAccountLink(params: {
    orgId: string;
    returnUrl: string;
    refreshUrl: string;
  }): Promise<{ accountId: string; onboardingUrl: string }>;

  public abstract createPlanPrice(params: {
    name: string;
    amount: number;
    currency: string;
    interval: BillingInterval;
    orgId?: string;
    planId?: string;
    productId?: string;
    idempotencyKey?: string;
  }): Promise<CreatePlanPriceResult>;

  public abstract createCheckoutSession(params: {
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
  }): Promise<{ sessionId: string; checkoutUrl: string }>;

  public abstract constructWebhookEvent(
    rawBody: Buffer | string,
    signature: string,
    webhookSecret: string,
  ): Record<string, unknown>;

  public abstract retrieveBalanceTransaction(
    balanceTransactionId: string,
  ): Promise<{ fee: number; net: number; currency: string } | null>;

  public abstract cancelSubscription(providerSubscriptionId: string): Promise<void>;
  public abstract pauseSubscription(providerSubscriptionId: string): Promise<void>;
  public abstract resumeSubscription(providerSubscriptionId: string): Promise<void>;

  public abstract retrieveSubscription(stripeSubscriptionId: string): Promise<{
    stripeSubscriptionId: string;
    status: string;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    latestInvoiceStatus: string | null;
  }>;

  public abstract createPlatformSubscriptionIntent(params: {
    customerId: string;
    priceId: string;
    paymentMethodId?: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SubscriptionPaymentIntentResult>;

  public abstract createSetupIntent(params: {
    customerId: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SetupIntentResult>;

  public abstract listCustomerPaymentMethods(customerId: string): Promise<{
    defaultPaymentMethodId: string | null;
    paymentMethods: SavedPaymentMethodItem[];
  }>;

  public abstract attachPaymentMethod(params: {
    customerId: string;
    paymentMethodId: string;
    setDefault?: boolean;
  }): Promise<SavedPaymentMethodItem>;

  public abstract setDefaultPaymentMethod(
    customerId: string,
    paymentMethodId: string,
  ): Promise<void>;

  public abstract detachPaymentMethod(
    customerId: string,
    paymentMethodId: string,
  ): Promise<void>;

  public abstract updateSubscriptionPlan(params: {
    stripeSubscriptionId: string;
    newPriceId: string;
    prorationBehavior?: 'always_invoice' | 'create_prorations' | 'none';
  }): Promise<{
    stripeSubscriptionId: string;
    status: string;
    currentPeriodEnd: Date | null;
  }>;

  public abstract setSubscriptionCancelAtPeriodEnd(params: {
    stripeSubscriptionId: string;
    cancelAtPeriodEnd: boolean;
  }): Promise<{
    stripeSubscriptionId: string;
    cancelAtPeriodEnd: boolean;
    currentPeriodEnd: Date | null;
  }>;

  public abstract createBillingPortalSession(params: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;

  public abstract createOneTimePaymentIntent(params: {
    customerId: string;
    amountMinor: number;
    currency: string;
    description?: string;
    paymentMethodId?: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<OneTimePaymentIntentResult>;

  public abstract createTuitionSubscriptionIntent(params: {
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
    paymentMethodId?: string;
    metadata?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<SubscriptionPaymentIntentResult>;

  public abstract issueRefund(params: {
    paymentIntentId: string;
    amountMinor?: number;
    reason?: 'duplicate' | 'fraudulent' | 'requested_by_customer';
    reverseTransfer?: boolean;
    refundApplicationFee?: boolean;
    idempotencyKey?: string;
  }): Promise<RefundResult>;
}
