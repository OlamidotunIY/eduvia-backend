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
}
