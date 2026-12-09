import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@modules/shared';
import { Prisma } from '@generated/prisma/client';
import { randomUUID } from 'node:crypto';
import {
  BillingEventType,
  IOrgBillingAccountRepository,
  IPaymentGatewayPort,
  PaymentProvider,
  SubscriptionStatus,
} from '../../domain';
import { BillingService } from '../services/billing.service';
import { LedgerService } from '../../infrastructure/services/ledger.service';

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly accountRepository: IOrgBillingAccountRepository,
    private readonly paymentGateway: IPaymentGatewayPort,
    private readonly billingService: BillingService,
    private readonly ledgerService: LedgerService,
  ) {}

  public async handleVerifiedEvent(
    source: 'platform' | 'connect',
    event: Record<string, unknown>,
  ): Promise<{ received: boolean; duplicate?: boolean }> {
    const stripeEventId = String(event.id ?? '');
    const eventType = String(event.type ?? '');
    const stripeAccountId =
      typeof event.account === 'string' ? event.account : null;

    if (!stripeEventId || !eventType) {
      return { received: true };
    }

    const existing = await this.prisma.stripeWebhookEvent.findUnique({
      where: { stripeEventId },
    });
    if (existing && existing.status === 'processed') {
      return { received: true, duplicate: true };
    }

    const recordId = existing?.id ?? randomUUID();
    if (!existing) {
      await this.prisma.stripeWebhookEvent.create({
        data: {
          id: recordId,
          stripeEventId,
          source,
          stripeAccountId,
          eventType,
          payload: event as unknown as Prisma.InputJsonValue,
          status: 'processing',
          attempts: 1,
        },
      });
    } else {
      await this.prisma.stripeWebhookEvent.update({
        where: { id: recordId },
        data: {
          status: 'processing',
          attempts: { increment: 1 },
        },
      });
    }

    try {
      const dataObject = ((event.data as Record<string, unknown> | undefined)
        ?.object ?? {}) as Record<string, unknown>;

      switch (eventType) {
        case 'account.updated':
          await this.handleAccountUpdated(dataObject);
          break;
        case 'payout.created':
        case 'payout.paid':
        case 'payout.failed':
        case 'payout.canceled':
          await this.handlePayoutEvent(dataObject, stripeAccountId);
          break;
        case 'invoice.paid':
        case 'invoice.payment_succeeded':
          await this.handleInvoicePaid(stripeEventId, dataObject, event);
          break;
        case 'invoice.payment_failed':
          await this.handleInvoiceFailed(stripeEventId, dataObject, event);
          break;
        case 'payment_intent.succeeded':
          await this.handlePaymentIntentSucceeded(dataObject);
          break;
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted':
          await this.handleSubscriptionLifecycle(stripeEventId, eventType, dataObject, event);
          break;
        case 'entitlements.active_entitlement_summary.updated':
          this.logger.log(
            `Stripe entitlement summary updated for customer ${String(dataObject.customer ?? 'unknown')}`,
          );
          break;
        case 'charge.refunded':
          await this.handleChargeRefunded(stripeEventId, dataObject, event);
          break;
        case 'charge.dispute.created':
          await this.handleDisputeCreated(dataObject);
          break;
        default:
          await this.prisma.stripeWebhookEvent.update({
            where: { id: recordId },
            data: { status: 'ignored', processedAt: new Date() },
          });
          return { received: true };
      }

      await this.prisma.stripeWebhookEvent.update({
        where: { id: recordId },
        data: { status: 'processed', processedAt: new Date(), lastError: null },
      });

      return { received: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Stripe webhook ${eventType} (${stripeEventId}) failed: ${message}`);
      await this.prisma.stripeWebhookEvent.update({
        where: { id: recordId },
        data: { status: 'failed', lastError: message },
      });
      throw error;
    }
  }

  private async handleAccountUpdated(accountObj: Record<string, unknown>): Promise<void> {
    const accountId = String(accountObj.id ?? '');
    if (!accountId) return;

    const billingAccount = await this.accountRepository.findByStripeAccountId(accountId);
    if (!billingAccount) {
      this.logger.warn(`account.updated received for unknown Stripe account ${accountId}`);
      return;
    }

    const requirements = (accountObj.requirements ?? {}) as Record<string, unknown>;
    billingAccount.updateConnectReadiness({
      chargesEnabled: Boolean(accountObj.charges_enabled),
      payoutsEnabled: Boolean(accountObj.payouts_enabled),
      detailsSubmitted: Boolean(accountObj.details_submitted),
      requirementsDue: {
        currentlyDue: Array.isArray(requirements.currently_due)
          ? requirements.currently_due
          : [],
        eventuallyDue: Array.isArray(requirements.eventually_due)
          ? requirements.eventually_due
          : [],
        pastDue: Array.isArray(requirements.past_due) ? requirements.past_due : [],
        disabledReason:
          typeof requirements.disabled_reason === 'string'
            ? requirements.disabled_reason
            : null,
      },
    });

    await this.accountRepository.save(billingAccount);
  }

  private async handlePayoutEvent(
    payoutObj: Record<string, unknown>,
    stripeAccountId: string | null,
  ): Promise<void> {
    const stripePayoutId = String(payoutObj.id ?? '');
    if (!stripePayoutId || !stripeAccountId) return;

    const billingAccount = await this.accountRepository.findByStripeAccountId(stripeAccountId);
    if (!billingAccount) return;

    const arrivalTs =
      typeof payoutObj.arrival_date === 'number'
        ? new Date(payoutObj.arrival_date * 1000)
        : null;

    await this.prisma.orgPayoutRecord.upsert({
      where: { stripePayoutId },
      create: {
        id: randomUUID(),
        orgId: billingAccount.orgId,
        stripeAccountId,
        stripePayoutId,
        amount: Number(payoutObj.amount ?? 0),
        currency: String(payoutObj.currency ?? 'USD').toUpperCase(),
        status: String(payoutObj.status ?? 'pending'),
        arrivalDate: arrivalTs,
        failureCode:
          typeof payoutObj.failure_code === 'string' ? payoutObj.failure_code : null,
        failureMessage:
          typeof payoutObj.failure_message === 'string'
            ? payoutObj.failure_message
            : null,
      },
      update: {
        status: String(payoutObj.status ?? 'pending'),
        arrivalDate: arrivalTs,
        failureCode:
          typeof payoutObj.failure_code === 'string' ? payoutObj.failure_code : null,
        failureMessage:
          typeof payoutObj.failure_message === 'string'
            ? payoutObj.failure_message
            : null,
      },
    });
  }

  private async handleInvoicePaid(
    stripeEventId: string,
    invoiceObj: Record<string, unknown>,
    rawEvent: Record<string, unknown>,
  ): Promise<void> {
    const stripeInvoiceId = String(invoiceObj.id ?? '');
    const parentSubDetails = (
      (invoiceObj.parent as Record<string, unknown> | undefined)
        ?.subscription_details as Record<string, unknown> | undefined
    );
    const metadata = {
      ...((parentSubDetails?.metadata as Record<string, unknown> | undefined) ?? {}),
      ...((invoiceObj.metadata as Record<string, unknown> | undefined) ?? {}),
    };
    const subscriptionId =
      typeof invoiceObj.subscription === 'string'
        ? invoiceObj.subscription
        : typeof parentSubDetails?.subscription === 'string'
          ? parentSubDetails.subscription
          : null;
    const customerId =
      typeof invoiceObj.customer === 'string' ? invoiceObj.customer : null;

    let orgId = typeof metadata.orgId === 'string' ? metadata.orgId : '';
    let payerUserId =
      typeof metadata.parentId === 'string'
        ? metadata.parentId
        : typeof metadata.payerUserId === 'string'
          ? metadata.payerUserId
          : null;
    let kind: 'platform_saas' | 'parent_tuition' = 'parent_tuition';

    const orgPlatformSub = subscriptionId
      ? await this.prisma.orgPlatformSubscription.findUnique({
          where: { stripeSubscriptionId: subscriptionId },
          include: { platformPlan: true },
        })
      : null;

    const parentSub =
      !orgPlatformSub && subscriptionId
        ? await this.prisma.parentSubscription.findFirst({
            where: { providerSubscriptionId: subscriptionId },
          })
        : null;

    if (orgPlatformSub) {
      orgId = orgPlatformSub.orgId;
      kind = 'platform_saas';
    } else if (parentSub) {
      orgId = parentSub.orgId;
      payerUserId = parentSub.parentId;
      kind = 'parent_tuition';
    } else if (!orgId && customerId) {
      const orgAccount = await this.accountRepository.findByStripeCustomerId(customerId);
      if (orgAccount) {
        orgId = orgAccount.orgId;
        kind = 'platform_saas';
      }
    }

    const total = Number(invoiceObj.total ?? invoiceObj.amount_paid ?? 0);
    const amountPaid = Number(invoiceObj.amount_paid ?? total);
    const currency = String(invoiceObj.currency ?? 'USD').toUpperCase();

    let savedInvoiceId: string | null = null;

    if (stripeInvoiceId && orgId) {
      const invoiceRecord = await this.prisma.billingInvoice.upsert({
        where: { stripeInvoiceId },
        create: {
          id: randomUUID(),
          orgId,
          payerUserId,
          kind,
          stripeInvoiceId,
          invoiceNumber: typeof invoiceObj.number === 'string' ? invoiceObj.number : null,
          status: String(invoiceObj.status ?? 'paid'),
          subtotal: Number(invoiceObj.subtotal ?? total),
          discountAmount: Number(invoiceObj.total_discount_amounts ?? 0) || 0,
          taxAmount: Number(invoiceObj.tax ?? 0) || 0,
          total,
          amountPaid,
          currency,
          hostedInvoiceUrl:
            typeof invoiceObj.hosted_invoice_url === 'string'
              ? invoiceObj.hosted_invoice_url
              : null,
          invoicePdfUrl:
            typeof invoiceObj.invoice_pdf === 'string' ? invoiceObj.invoice_pdf : null,
          periodStart:
            typeof invoiceObj.period_start === 'number'
              ? new Date(invoiceObj.period_start * 1000)
              : null,
          periodEnd:
            typeof invoiceObj.period_end === 'number'
              ? new Date(invoiceObj.period_end * 1000)
              : null,
          paidAt: new Date(),
        },
        update: {
          status: String(invoiceObj.status ?? 'paid'),
          amountPaid,
          hostedInvoiceUrl:
            typeof invoiceObj.hosted_invoice_url === 'string'
              ? invoiceObj.hosted_invoice_url
              : undefined,
          invoicePdfUrl:
            typeof invoiceObj.invoice_pdf === 'string'
              ? invoiceObj.invoice_pdf
              : undefined,
          paidAt: new Date(),
        },
      });
      savedInvoiceId = invoiceRecord.id;

      const paymentIntentId =
        typeof invoiceObj.payment_intent === 'string'
          ? invoiceObj.payment_intent
          : null;
      const chargeId =
        typeof invoiceObj.charge === 'string' ? invoiceObj.charge : null;
      const appliedFeeBps =
        kind === 'parent_tuition'
          ? parentSub?.appliedPlatformFeeBps ??
            (Number(metadata.appliedPlatformFeeBps) || 3000)
          : 0;
      const computedPlatformFee =
        kind === 'parent_tuition'
          ? Math.round((amountPaid * appliedFeeBps) / 10000)
          : Number(invoiceObj.application_fee_amount ?? 0);

      const savedTx = await this.prisma.paymentTransaction.upsert({
        where: { idempotencyKey: `inv_${stripeInvoiceId}` },
        create: {
          id: randomUUID(),
          kind,
          orgId,
          payerUserId,
          parentSubscriptionId: parentSub?.id ?? null,
          orgPlatformSubId: orgPlatformSub?.id ?? null,
          invoiceId: invoiceRecord.id,
          idempotencyKey: `inv_${stripeInvoiceId}`,
          stripePaymentIntentId: paymentIntentId,
          stripeChargeId: chargeId,
          grossAmount: amountPaid,
          platformFeeAmount: computedPlatformFee,
          netAmount: Math.max(0, amountPaid - computedPlatformFee),
          currency,
          status: 'succeeded',
          paidAt: new Date(),
        },
        update: {
          status: 'succeeded',
          stripeChargeId: chargeId ?? undefined,
          paidAt: new Date(),
        },
      });

      // Merchant of Record: hold 100% of parent tuition in billing-period escrow until periodEnd
      if (kind === 'parent_tuition' && amountPaid > 0) {
        const periodStart =
          invoiceRecord.periodStart ?? parentSub?.currentPeriodStart ?? new Date();
        const defaultEnd = new Date(periodStart.getTime() + 30 * 24 * 60 * 60 * 1000);
        const periodEnd =
          invoiceRecord.periodEnd ?? parentSub?.currentPeriodEnd ?? defaultEnd;

        await this.ledgerService.recordTuitionEscrow({
          orgId,
          parentSubscriptionId: parentSub?.id ?? null,
          paymentTransactionId: savedTx.id,
          stripePaymentIntentId: paymentIntentId,
          grossAmountMinor: amountPaid,
          currency,
          appliedPlatformFeeBps: appliedFeeBps,
          totalPeriodLessons: parentSub?.totalLessonsPerInterval ?? 8,
          periodStart,
          periodEnd,
          description: `Parent tuition held in escrow for billing period ending ${periodEnd.toISOString().slice(0, 10)}`,
        });
      }
    }

    if (orgPlatformSub) {
      await this.prisma.orgPlatformSubscription.update({
        where: { id: orgPlatformSub.id },
        data: { status: 'active' },
      });
      await this.prisma.orgBillingAccount.update({
        where: { orgId: orgPlatformSub.orgId },
        data: {
          stripePlatformSubscriptionId: orgPlatformSub.stripeSubscriptionId,
          planTier: orgPlatformSub.platformPlan.tier,
          freeTierActive: orgPlatformSub.platformPlan.tier === 'free',
          currentPeriodEnd: orgPlatformSub.currentPeriodEnd,
          cancelAtPeriodEnd: false,
        },
      });
      await this.billingService.upgradeOrgTier(orgPlatformSub.orgId, {
        tier: orgPlatformSub.platformPlan.tier as never,
      });
    }

    if (parentSub) {
      await this.prisma.parentSubscription.update({
        where: { id: parentSub.id },
        data: {
          status: 'active',
          ...(savedInvoiceId ? { latestInvoiceId: savedInvoiceId } : {}),
        },
      });
    }

    if (subscriptionId) {
      await this.billingService.processWebhook(
        PaymentProvider.stripe,
        stripeEventId,
        BillingEventType.subscription_renewed,
        orgId || 'unknown',
        undefined,
        subscriptionId,
        amountPaid,
        currency,
        rawEvent,
      );
    }
  }

  private async handlePaymentIntentSucceeded(
    piObj: Record<string, unknown>,
  ): Promise<void> {
    const paymentIntentId = String(piObj.id ?? '');
    const metadata = (piObj.metadata ?? {}) as Record<string, unknown>;
    if (!paymentIntentId || metadata.kind !== 'ai_token_top_up') {
      return;
    }

    const orgId = typeof metadata.orgId === 'string' ? metadata.orgId : '';
    const packId = typeof metadata.packId === 'string' ? metadata.packId : '';
    if (!orgId || !packId) return;

    const amount = Number(piObj.amount_received ?? piObj.amount ?? 0);
    const currency = String(piObj.currency ?? 'USD').toUpperCase();

    const existingTx = await this.prisma.paymentTransaction.findUnique({
      where: { idempotencyKey: `pi_${paymentIntentId}` },
    });
    if (existingTx) {
      return;
    }

    await this.prisma.paymentTransaction.create({
      data: {
        id: randomUUID(),
        kind: 'ai_token_top_up',
        orgId,
        idempotencyKey: `pi_${paymentIntentId}`,
        stripePaymentIntentId: paymentIntentId,
        grossAmount: amount,
        platformFeeAmount: 0,
        netAmount: amount,
        currency,
        status: 'succeeded',
        paidAt: new Date(),
      },
    });

    await this.billingService.purchaseAiTokenPack(orgId, {
      packId,
      paymentReference: paymentIntentId,
    });
  }

  private async handleInvoiceFailed(
    stripeEventId: string,
    invoiceObj: Record<string, unknown>,
    rawEvent: Record<string, unknown>,
  ): Promise<void> {
    const subscriptionId =
      typeof invoiceObj.subscription === 'string' ? invoiceObj.subscription : null;
    const metadata = (invoiceObj.metadata ?? {}) as Record<string, unknown>;
    const orgId = typeof metadata.orgId === 'string' ? metadata.orgId : 'unknown';

    if (subscriptionId) {
      await this.billingService.processWebhook(
        PaymentProvider.stripe,
        stripeEventId,
        BillingEventType.payment_failed,
        orgId,
        undefined,
        subscriptionId,
        Number(invoiceObj.amount_due ?? 0),
        String(invoiceObj.currency ?? 'USD').toUpperCase(),
        rawEvent,
      );
    }
  }

  private async handleSubscriptionLifecycle(
    stripeEventId: string,
    eventType: string,
    subObj: Record<string, unknown>,
    rawEvent: Record<string, unknown>,
  ): Promise<void> {
    const stripeSubId = String(subObj.id ?? '');
    if (!stripeSubId) return;

    const orgSub = await this.prisma.orgPlatformSubscription.findUnique({
      where: { stripeSubscriptionId: stripeSubId },
    });
    if (orgSub) {
      const nextStatus =
        eventType === 'customer.subscription.deleted'
          ? SubscriptionStatus.cancelled
          : ((subObj.status as SubscriptionStatus) ?? orgSub.status);
      await this.prisma.orgPlatformSubscription.update({
        where: { id: orgSub.id },
        data: {
          status: nextStatus,
          cancelAtPeriodEnd: Boolean(subObj.cancel_at_period_end),
          currentPeriodEnd:
            typeof subObj.current_period_end === 'number'
              ? new Date(subObj.current_period_end * 1000)
              : orgSub.currentPeriodEnd,
          cancelledAt:
            eventType === 'customer.subscription.deleted' ? new Date() : orgSub.cancelledAt,
        },
      });
      return;
    }

    if (eventType === 'customer.subscription.deleted') {
      const metadata = (subObj.metadata ?? {}) as Record<string, unknown>;
      await this.billingService.processWebhook(
        PaymentProvider.stripe,
        stripeEventId,
        BillingEventType.subscription_cancelled,
        typeof metadata.orgId === 'string' ? metadata.orgId : 'unknown',
        undefined,
        stripeSubId,
        undefined,
        undefined,
        rawEvent,
      );
    }
  }

  private async handleChargeRefunded(
    stripeEventId: string,
    chargeObj: Record<string, unknown>,
    rawEvent: Record<string, unknown>,
  ): Promise<void> {
    const chargeId = String(chargeObj.id ?? '');
    if (!chargeId) return;

    const tx = await this.prisma.paymentTransaction.findUnique({
      where: { stripeChargeId: chargeId },
    });
    if (!tx) return;

    const amountRefunded = Number(chargeObj.amount_refunded ?? 0);
    const isFullRefund = amountRefunded >= tx.grossAmount;

    await this.prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: isFullRefund ? 'refunded' : 'partially_refunded',
      },
    });

    await this.prisma.refundRecord.upsert({
      where: { stripeRefundId: `re_${stripeEventId}` },
      create: {
        id: randomUUID(),
        paymentTransactionId: tx.id,
        orgId: tx.orgId,
        stripeRefundId: `re_${stripeEventId}`,
        amount: amountRefunded,
        currency: tx.currency,
        status: 'succeeded',
      },
      update: {
        amount: amountRefunded,
        status: 'succeeded',
      },
    });

    // Sync external/Stripe-dashboard refund into the double-entry escrow ledger if not already recorded
    const hold = await this.prisma.tuitionEscrowHold.findUnique({
      where: { paymentTransactionId: tx.id },
    });
    if (hold && amountRefunded > hold.refundedAmountMinor) {
      const incrementalRefund = amountRefunded - hold.refundedAmountMinor;
      await this.ledgerService.recordEscrowRefund({
        escrowHoldId: hold.id,
        refundAmountMinor: incrementalRefund,
        refundReferenceId: `webhook_${stripeEventId}`,
        reason: 'Stripe refund synced from charge.refunded webhook',
      });
    }

    await this.billingService.processWebhook(
      PaymentProvider.stripe,
      stripeEventId,
      BillingEventType.refund_issued,
      tx.orgId,
      tx.parentSubscriptionId ?? undefined,
      undefined,
      amountRefunded,
      tx.currency,
      rawEvent,
    );
  }

  private async handleDisputeCreated(disputeObj: Record<string, unknown>): Promise<void> {
    const chargeId =
      typeof disputeObj.charge === 'string' ? disputeObj.charge : '';
    if (!chargeId) return;

    const tx = await this.prisma.paymentTransaction.findUnique({
      where: { stripeChargeId: chargeId },
    });
    if (!tx) return;

    await this.prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: 'disputed',
        failureCode: typeof disputeObj.reason === 'string' ? disputeObj.reason : 'dispute',
      },
    });
  }
}
