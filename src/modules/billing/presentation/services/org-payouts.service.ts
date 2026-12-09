import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createCipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '@modules/shared';
import {
  EnrollmentRefundRequestStatus,
  EnrollmentRefundRequestType,
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  LedgerOwnerType,
  OrgPayoutMethod,
  OrgPayoutRequestStatus,
  OrgPayoutSchedule,
  Prisma,
  TuitionEscrowStatus,
} from '@generated/prisma/client';
import { IPaymentGatewayPort } from '../../domain';
import { LedgerService } from '../../infrastructure/services/ledger.service';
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

export const MINIMUM_PAYOUT_MINOR = 2500; // $25.00

const COUNTRY_DEFAULT_CURRENCY: Record<string, string> = {
  US: 'USD',
  CA: 'CAD',
  GB: 'GBP',
  NG: 'NGN',
  GH: 'GHS',
  KE: 'KES',
  ZA: 'ZAR',
  AU: 'AUD',
  NZ: 'NZD',
  IE: 'EUR',
  DE: 'EUR',
  FR: 'EUR',
  NL: 'EUR',
  ES: 'EUR',
  IT: 'EUR',
  IN: 'INR',
};

@Injectable()
export class OrgPayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgerService: LedgerService,
    @Optional()
    @Inject(IPaymentGatewayPort)
    private readonly paymentGateway?: IPaymentGatewayPort,
  ) {}

  private maskSecret(value?: string | null): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    if (trimmed.length <= 4) return `****${trimmed}`;
    return `****${trimmed.slice(-4)}`;
  }

  private encryptPayload(data: Record<string, unknown>): Record<string, string> {
    const secret =
      process.env.PAYOUT_ENCRYPTION_KEY ||
      process.env.JWT_SECRET ||
      'eduvia-payout-default-dev-key';
    const key = createHash('sha256').update(secret).digest();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const plaintext = JSON.stringify(data);
    const encrypted = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return {
      alg: 'aes-256-gcm',
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
    };
  }

  private inferDefaultCountry(org: {
    country?: string | null;
    supportedCountries?: unknown;
  }): string {
    const candidates: string[] = [];
    if (org.country) candidates.push(org.country);
    if (Array.isArray(org.supportedCountries)) {
      for (const item of org.supportedCountries) {
        if (typeof item === 'string' && item.trim()) candidates.push(item);
      }
    }
    const first = candidates[0]?.trim().toUpperCase();
    return first && first.length === 2 ? first : 'CA';
  }

  public async getOrgPayoutProfile(orgId: string): Promise<OrgPayoutProfileDto> {
    const [existing, org] = await Promise.all([
      this.prisma.orgPayoutProfile.findUnique({ where: { orgId } }),
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: {
          name: true,
          country: true,
          supportedCountries: true,
          publicContactEmail: true,
        },
      }),
    ]);

    if (existing) {
      return {
        id: existing.id,
        orgId: existing.orgId,
        method: existing.method,
        country: existing.country,
        currency: existing.currency,
        accountHolderName: existing.accountHolderName,
        payoutEmail: existing.payoutEmail,
        bankName: existing.bankName,
        accountNumberMasked: existing.accountNumberMasked,
        routingCodeMasked: existing.routingCodeMasked,
        payoutSchedule: existing.payoutSchedule,
        isConfigured: existing.isConfigured,
        minimumPayoutMinor: MINIMUM_PAYOUT_MINOR,
        updatedAt: existing.updatedAt,
      };
    }

    const defaultCountry = org ? this.inferDefaultCountry(org) : 'CA';
    const defaultCurrency = COUNTRY_DEFAULT_CURRENCY[defaultCountry] ?? 'USD';

    return {
      id: null,
      orgId,
      method: OrgPayoutMethod.bank_transfer,
      country: defaultCountry,
      currency: defaultCurrency,
      accountHolderName: org?.name ?? '',
      payoutEmail: org?.publicContactEmail ?? null,
      bankName: null,
      accountNumberMasked: null,
      routingCodeMasked: null,
      payoutSchedule: OrgPayoutSchedule.on_demand,
      isConfigured: false,
      minimumPayoutMinor: MINIMUM_PAYOUT_MINOR,
      updatedAt: null,
    };
  }

  public async upsertOrgPayoutProfile(
    orgId: string,
    userId: string,
    dto: UpsertOrgPayoutProfileDto,
  ): Promise<OrgPayoutProfileDto> {
    const existing = await this.prisma.orgPayoutProfile.findUnique({
      where: { orgId },
    });

    const requiresBankFields = dto.method === OrgPayoutMethod.bank_transfer;
    const requiresEmail =
      dto.method === OrgPayoutMethod.paypal ||
      dto.method === OrgPayoutMethod.wise ||
      dto.method === OrgPayoutMethod.interac;

    if (requiresEmail && !dto.payoutEmail?.trim()) {
      throw new BadRequestException(
        'Payout email is required for PayPal, Wise, or Interac e-Transfer.',
      );
    }

    if (requiresBankFields) {
      const hasBankName = Boolean(dto.bankName?.trim() || existing?.bankName);
      const hasAccount = Boolean(
        dto.accountNumber?.trim() || existing?.accountNumberMasked,
      );
      if (!hasBankName || !hasAccount) {
        throw new BadRequestException(
          'Bank name and account number / IBAN are required for Bank Transfer payouts.',
        );
      }
    }

    const country = dto.country.trim().toUpperCase();
    const currency = dto.currency.trim().toUpperCase();
    const accountNumberMasked = dto.accountNumber?.trim()
      ? this.maskSecret(dto.accountNumber)
      : existing?.accountNumberMasked ?? null;
    const routingCodeMasked = dto.routingCode?.trim()
      ? this.maskSecret(dto.routingCode)
      : existing?.routingCodeMasked ?? null;

    const encryptedDetails =
      dto.accountNumber?.trim() || dto.routingCode?.trim() || dto.swiftBic?.trim()
        ? (this.encryptPayload({
            accountNumber: dto.accountNumber?.trim() || null,
            routingCode: dto.routingCode?.trim() || null,
            swiftBic: dto.swiftBic?.trim() || null,
          }) as unknown as Prisma.InputJsonValue)
        : ((existing?.accountDetailsEncrypted ?? undefined) as
            | Prisma.InputJsonValue
            | undefined);

    const saved = await this.prisma.orgPayoutProfile.upsert({
      where: { orgId },
      create: {
        id: randomUUID(),
        orgId,
        method: dto.method,
        country,
        currency,
        accountHolderName: dto.accountHolderName.trim(),
        payoutEmail: dto.payoutEmail?.trim() || null,
        bankName: dto.bankName?.trim() || null,
        accountNumberMasked,
        routingCodeMasked,
        accountDetailsEncrypted: encryptedDetails,
        payoutSchedule: dto.payoutSchedule ?? OrgPayoutSchedule.on_demand,
        isConfigured: true,
        updatedByUserId: userId,
      },
      update: {
        method: dto.method,
        country,
        currency,
        accountHolderName: dto.accountHolderName.trim(),
        payoutEmail: dto.payoutEmail?.trim() ?? null,
        bankName: dto.bankName?.trim() ?? existing?.bankName ?? null,
        accountNumberMasked,
        routingCodeMasked,
        ...(encryptedDetails !== undefined
          ? { accountDetailsEncrypted: encryptedDetails }
          : {}),
        ...(dto.payoutSchedule ? { payoutSchedule: dto.payoutSchedule } : {}),
        isConfigured: true,
        updatedByUserId: userId,
      },
    });

    return {
      id: saved.id,
      orgId: saved.orgId,
      method: saved.method,
      country: saved.country,
      currency: saved.currency,
      accountHolderName: saved.accountHolderName,
      payoutEmail: saved.payoutEmail,
      bankName: saved.bankName,
      accountNumberMasked: saved.accountNumberMasked,
      routingCodeMasked: saved.routingCodeMasked,
      payoutSchedule: saved.payoutSchedule,
      isConfigured: saved.isConfigured,
      minimumPayoutMinor: MINIMUM_PAYOUT_MINOR,
      updatedAt: saved.updatedAt,
    };
  }

  public async getOrgWalletSummary(orgId: string): Promise<OrgWalletSummaryDto> {
    // Automatically settle any matured billing-period escrow holds first
    await this.ledgerService.settleMaturedEscrowHolds(orgId);

    const [balances, payoutProfile, escrowHolds, payoutRequests, journals] =
      await Promise.all([
        this.ledgerService.getOrgBalances(orgId),
        this.getOrgPayoutProfile(orgId),
        this.prisma.tuitionEscrowHold.findMany({
          where: { orgId },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        this.prisma.orgPayoutRequest.findMany({
          where: { orgId },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        this.prisma.ledgerJournal.findMany({
          where: { orgId },
          include: { entries: true },
          orderBy: { createdAt: 'desc' },
          take: 40,
        }),
      ]);

    return {
      balances,
      payoutProfile,
      escrowHolds: escrowHolds.map((h) => ({
        id: h.id,
        orgId: h.orgId,
        parentSubscriptionId: h.parentSubscriptionId,
        currency: h.currency,
        grossAmountMinor: h.grossAmountMinor,
        refundedAmountMinor: h.refundedAmountMinor,
        appliedPlatformFeeBps: h.appliedPlatformFeeBps,
        totalPeriodLessons: h.totalPeriodLessons,
        periodStart: h.periodStart,
        periodEnd: h.periodEnd,
        status: h.status,
        platformFeeSettledMinor: h.platformFeeSettledMinor,
        orgNetSettledMinor: h.orgNetSettledMinor,
        settledAt: h.settledAt,
        createdAt: h.createdAt,
      })),
      payoutRequests: payoutRequests.map((r) => ({
        id: r.id,
        orgId: r.orgId,
        amountMinor: r.amountMinor,
        currency: r.currency,
        status: r.status,
        method: r.method,
        externalReference: r.externalReference,
        failureReason: r.failureReason,
        processedAt: r.processedAt,
        createdAt: r.createdAt,
      })),
      recentJournals: journals.map((j) => {
        const debitSum = j.entries
          .filter((e) => e.direction === LedgerDirection.debit)
          .reduce((sum, e) => sum + e.amountMinor, 0);
        return {
          id: j.id,
          journalType: j.journalType,
          currency: j.currency,
          description: j.description,
          amountMinor: debitSum,
          referenceType: j.referenceType,
          referenceId: j.referenceId,
          createdAt: j.createdAt,
        };
      }),
      minimumPayoutMinor: MINIMUM_PAYOUT_MINOR,
    };
  }

  public async requestOrgPayout(
    orgId: string,
    userId: string,
    dto: RequestOrgPayoutDto,
  ): Promise<OrgPayoutRequestDto> {
    if (dto.amountMinor < MINIMUM_PAYOUT_MINOR) {
      throw new BadRequestException(
        `Minimum payout withdrawal is ${(MINIMUM_PAYOUT_MINOR / 100).toFixed(2)}.`,
      );
    }

    const profile = await this.prisma.orgPayoutProfile.findUnique({
      where: { orgId },
    });
    if (!profile || !profile.isConfigured) {
      throw new BadRequestException(
        'Please save your payout destination details before requesting a withdrawal.',
      );
    }

    const currency = dto.currency.trim().toUpperCase();
    await this.ledgerService.settleMaturedEscrowHolds(orgId);

    const request = await this.prisma.$transaction(async (tx) => {
      const availableAcc = await this.ledgerService.ensureAccount(
        LedgerOwnerType.organization,
        orgId,
        LedgerAccountType.org_available,
        currency,
        tx,
      );

      if (availableAcc.balanceMinor < dto.amountMinor) {
        throw new BadRequestException(
          `Insufficient available balance in ${currency}. Available: ${(availableAcc.balanceMinor / 100).toFixed(2)}.`,
        );
      }

      const requestId = randomUUID();
      await this.ledgerService.postJournal(
        {
          idempotencyKey: `payout_req_${requestId}`,
          journalType: LedgerJournalType.payout_requested,
          currency,
          orgId,
          referenceType: 'org_payout_request',
          referenceId: requestId,
          description: `Payout withdrawal requested via ${profile.method}`,
          lines: [
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: orgId,
              accountType: LedgerAccountType.org_available,
              direction: LedgerDirection.debit,
              amountMinor: dto.amountMinor,
            },
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: orgId,
              accountType: LedgerAccountType.org_payout_reserved,
              direction: LedgerDirection.credit,
              amountMinor: dto.amountMinor,
            },
          ],
        },
        tx,
      );

      return tx.orgPayoutRequest.create({
        data: {
          id: requestId,
          orgId,
          payoutProfileId: profile.id,
          amountMinor: dto.amountMinor,
          currency,
          status: OrgPayoutRequestStatus.pending,
          method: profile.method,
          destinationSnapshot: {
            method: profile.method,
            country: profile.country,
            currency: profile.currency,
            accountHolderName: profile.accountHolderName,
            payoutEmail: profile.payoutEmail,
            bankName: profile.bankName,
            accountNumberMasked: profile.accountNumberMasked,
            routingCodeMasked: profile.routingCodeMasked,
          },
          requestedByUserId: userId,
        },
      });
    });

    return {
      id: request.id,
      orgId: request.orgId,
      amountMinor: request.amountMinor,
      currency: request.currency,
      status: request.status,
      method: request.method,
      externalReference: request.externalReference,
      failureReason: request.failureReason,
      processedAt: request.processedAt,
      createdAt: request.createdAt,
    };
  }

  public async listPlatformPayoutRequests(
    status?: OrgPayoutRequestStatus,
  ): Promise<OrgPayoutRequestDto[]> {
    const rows = await this.prisma.orgPayoutRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => ({
      id: r.id,
      orgId: r.orgId,
      amountMinor: r.amountMinor,
      currency: r.currency,
      status: r.status,
      method: r.method,
      externalReference: r.externalReference,
      failureReason: r.failureReason,
      processedAt: r.processedAt,
      createdAt: r.createdAt,
    }));
  }

  public async markPayoutRequestPaid(
    requestId: string,
    adminUserId: string,
    dto: MarkPayoutRequestPaidDto,
  ): Promise<OrgPayoutRequestDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const req = await tx.orgPayoutRequest.findUnique({
        where: { id: requestId },
      });
      if (!req) {
        throw new NotFoundException(`Payout request '${requestId}' not found.`);
      }
      if (
        req.status !== OrgPayoutRequestStatus.pending &&
        req.status !== OrgPayoutRequestStatus.processing
      ) {
        throw new BadRequestException(
          `Payout request is already '${req.status}'.`,
        );
      }

      await this.ledgerService.postJournal(
        {
          idempotencyKey: `payout_paid_${req.id}`,
          journalType: LedgerJournalType.payout_paid,
          currency: req.currency,
          orgId: req.orgId,
          referenceType: 'org_payout_request',
          referenceId: req.id,
          description: `Payout disbursed (${dto.externalReference.trim()})`,
          metadata: { externalReference: dto.externalReference.trim() },
          lines: [
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: req.orgId,
              accountType: LedgerAccountType.org_payout_reserved,
              direction: LedgerDirection.debit,
              amountMinor: req.amountMinor,
            },
            {
              ownerType: LedgerOwnerType.platform,
              ownerId: 'platform',
              accountType: LedgerAccountType.payout_clearing,
              direction: LedgerDirection.credit,
              amountMinor: req.amountMinor,
            },
          ],
        },
        tx,
      );

      return tx.orgPayoutRequest.update({
        where: { id: req.id },
        data: {
          status: OrgPayoutRequestStatus.paid,
          externalReference: dto.externalReference.trim(),
          processedByUserId: adminUserId,
          processedAt: new Date(),
        },
      });
    });

    return {
      id: updated.id,
      orgId: updated.orgId,
      amountMinor: updated.amountMinor,
      currency: updated.currency,
      status: updated.status,
      method: updated.method,
      externalReference: updated.externalReference,
      failureReason: updated.failureReason,
      processedAt: updated.processedAt,
      createdAt: updated.createdAt,
    };
  }

  public async rejectPayoutRequest(
    requestId: string,
    adminUserId: string,
    dto: RejectPayoutRequestDto,
  ): Promise<OrgPayoutRequestDto> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const req = await tx.orgPayoutRequest.findUnique({
        where: { id: requestId },
      });
      if (!req) {
        throw new NotFoundException(`Payout request '${requestId}' not found.`);
      }
      if (
        req.status !== OrgPayoutRequestStatus.pending &&
        req.status !== OrgPayoutRequestStatus.processing
      ) {
        throw new BadRequestException(
          `Payout request is already '${req.status}'.`,
        );
      }

      await this.ledgerService.postJournal(
        {
          idempotencyKey: `payout_rev_${req.id}`,
          journalType: LedgerJournalType.payout_reversed,
          currency: req.currency,
          orgId: req.orgId,
          referenceType: 'org_payout_request',
          referenceId: req.id,
          description: `Payout rejected and returned to available balance: ${dto.failureReason.trim()}`,
          lines: [
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: req.orgId,
              accountType: LedgerAccountType.org_payout_reserved,
              direction: LedgerDirection.debit,
              amountMinor: req.amountMinor,
            },
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: req.orgId,
              accountType: LedgerAccountType.org_available,
              direction: LedgerDirection.credit,
              amountMinor: req.amountMinor,
            },
          ],
        },
        tx,
      );

      return tx.orgPayoutRequest.update({
        where: { id: req.id },
        data: {
          status: OrgPayoutRequestStatus.failed,
          failureReason: dto.failureReason.trim(),
          processedByUserId: adminUserId,
          processedAt: new Date(),
        },
      });
    });

    return {
      id: updated.id,
      orgId: updated.orgId,
      amountMinor: updated.amountMinor,
      currency: updated.currency,
      status: updated.status,
      method: updated.method,
      externalReference: updated.externalReference,
      failureReason: updated.failureReason,
      processedAt: updated.processedAt,
      createdAt: updated.createdAt,
    };
  }

  // -------------------------------------------------------------------------
  // Missed-Lesson Refunds & Mid-Enrollment Cancellations / Disputes
  // -------------------------------------------------------------------------

  public async createEnrollmentRefundRequest(
    parentUserId: string,
    subscriptionId: string,
    dto: CreateEnrollmentRefundRequestDto,
  ): Promise<EnrollmentRefundRequestDto> {
    const sub = await this.prisma.parentSubscription.findFirst({
      where: { id: subscriptionId, parentId: parentUserId },
    });
    if (!sub) {
      throw new NotFoundException(
        `Parent enrollment subscription '${subscriptionId}' not found.`,
      );
    }

    const hold = await this.prisma.tuitionEscrowHold.findFirst({
      where: {
        parentSubscriptionId: sub.id,
        status: {
          in: [TuitionEscrowStatus.holding, TuitionEscrowStatus.disputed],
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (!hold) {
      throw new BadRequestException(
        'No active billing-period escrow hold found for this enrollment.',
      );
    }

    const remainingEscrow = Math.max(
      0,
      hold.grossAmountMinor - hold.refundedAmountMinor,
    );
    if (remainingEscrow <= 0) {
      throw new BadRequestException(
        'This billing period has already been fully refunded.',
      );
    }

    const totalLessons = Math.max(
      1,
      hold.totalPeriodLessons || sub.totalLessonsPerInterval || 8,
    );

    let requestedRefundMinor = dto.requestedRefundMinor;
    if (!requestedRefundMinor) {
      if (dto.missedLessonCount && dto.missedLessonCount > 0) {
        const cappedMissed = Math.min(dto.missedLessonCount, totalLessons);
        requestedRefundMinor = Math.round(
          (hold.grossAmountMinor * cappedMissed) / totalLessons,
        );
      } else {
        requestedRefundMinor = remainingEscrow;
      }
    }
    requestedRefundMinor = Math.min(requestedRefundMinor, remainingEscrow);

    const created = await this.prisma.$transaction(async (tx) => {
      // Freeze month-end auto-settlement while dispute/refund is under review
      await tx.tuitionEscrowHold.update({
        where: { id: hold.id },
        data: { status: TuitionEscrowStatus.disputed },
      });

      return tx.enrollmentRefundRequest.create({
        data: {
          id: randomUUID(),
          orgId: sub.orgId,
          parentSubscriptionId: sub.id,
          escrowHoldId: hold.id,
          parentUserId,
          type: dto.type,
          missedLessonCount: dto.missedLessonCount ?? null,
          totalPeriodLessons: totalLessons,
          requestedRefundMinor,
          currency: hold.currency,
          reason: dto.reason.trim(),
          status: EnrollmentRefundRequestStatus.pending_review,
        },
      });
    });

    return this.mapRefundRequest(created);
  }

  public async listParentRefundRequests(
    parentUserId: string,
  ): Promise<EnrollmentRefundRequestDto[]> {
    const rows = await this.prisma.enrollmentRefundRequest.findMany({
      where: { parentUserId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => this.mapRefundRequest(r));
  }

  public async listOrgRefundRequests(
    orgId: string,
  ): Promise<EnrollmentRefundRequestDto[]> {
    const rows = await this.prisma.enrollmentRefundRequest.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => this.mapRefundRequest(r));
  }

  public async listPlatformRefundRequests(
    status?: EnrollmentRefundRequestStatus,
  ): Promise<EnrollmentRefundRequestDto[]> {
    const rows = await this.prisma.enrollmentRefundRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => this.mapRefundRequest(r));
  }

  public async resolveEnrollmentRefundRequest(
    requestId: string,
    adminUserId: string,
    dto: ResolveEnrollmentRefundRequestDto,
  ): Promise<EnrollmentRefundRequestDto> {
    const req = await this.prisma.enrollmentRefundRequest.findUnique({
      where: { id: requestId },
      include: { escrowHold: true },
    });
    if (!req) {
      throw new NotFoundException(`Refund request '${requestId}' not found.`);
    }
    if (req.status !== EnrollmentRefundRequestStatus.pending_review) {
      throw new BadRequestException(
        `Refund request is already '${req.status}'.`,
      );
    }

    if (dto.decision === 'reject') {
      const updated = await this.prisma.$transaction(async (tx) => {
        const res = await tx.enrollmentRefundRequest.update({
          where: { id: req.id },
          data: {
            status: EnrollmentRefundRequestStatus.rejected,
            reviewedByUserId: adminUserId,
            resolutionNotes: dto.resolutionNotes?.trim() || null,
            resolvedAt: new Date(),
          },
        });
        const otherPending = await tx.enrollmentRefundRequest.count({
          where: {
            escrowHoldId: req.escrowHoldId,
            status: EnrollmentRefundRequestStatus.pending_review,
          },
        });
        if (
          otherPending === 0 &&
          req.escrowHold.status === TuitionEscrowStatus.disputed
        ) {
          await tx.tuitionEscrowHold.update({
            where: { id: req.escrowHoldId },
            data: { status: TuitionEscrowStatus.holding },
          });
        }
        return res;
      });
      return this.mapRefundRequest(updated);
    }

    const remainingEscrow = Math.max(
      0,
      req.escrowHold.grossAmountMinor - req.escrowHold.refundedAmountMinor,
    );
    const approvedMinor = Math.min(
      dto.approvedRefundMinor ?? req.requestedRefundMinor,
      remainingEscrow,
    );
    if (approvedMinor <= 0) {
      throw new BadRequestException(
        'Approved refund amount must be greater than zero.',
      );
    }

    let stripeRefundId: string | null = null;
    if (
      req.escrowHold.stripePaymentIntentId &&
      this.paymentGateway?.isConfigured()
    ) {
      const stripeRefund = await this.paymentGateway.issueRefund({
        paymentIntentId: req.escrowHold.stripePaymentIntentId,
        amountMinor: approvedMinor,
        reason: 'requested_by_customer',
        reverseTransfer: false,
        refundApplicationFee: false,
        idempotencyKey: `escrow_dispute_refund_${req.id}`,
      });
      stripeRefundId = stripeRefund.stripeRefundId;
    }

    const isMidPeriodCancel =
      req.type === EnrollmentRefundRequestType.mid_period_cancellation;

    // Deduct refund directly from escrow (0% platform fee on refunded funds!)
    // If mid-period cancellation, immediately settle the remaining balance between Eduvia & Org.
    await this.ledgerService.recordEscrowRefund({
      escrowHoldId: req.escrowHoldId,
      refundAmountMinor: approvedMinor,
      refundReferenceId: stripeRefundId ?? req.id,
      reason: `${req.type}: ${req.reason}`,
      settleRemainingImmediately: isMidPeriodCancel,
    });

    if (isMidPeriodCancel) {
      const sub = await this.prisma.parentSubscription.findUnique({
        where: { id: req.parentSubscriptionId },
      });
      if (sub) {
        if (sub.providerSubscriptionId && this.paymentGateway?.isConfigured()) {
          try {
            await this.paymentGateway.cancelSubscription(
              sub.providerSubscriptionId,
            );
          } catch {
            // Subscription may already be cancelled on Stripe
          }
        }
        await this.prisma.parentSubscription.update({
          where: { id: sub.id },
          data: {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancelReason: dto.resolutionNotes?.trim() || req.reason,
          },
        });
      }
    }

    const updated = await this.prisma.enrollmentRefundRequest.update({
      where: { id: req.id },
      data: {
        status: EnrollmentRefundRequestStatus.refunded,
        approvedRefundMinor: approvedMinor,
        stripeRefundId,
        reviewedByUserId: adminUserId,
        resolutionNotes: dto.resolutionNotes?.trim() || null,
        resolvedAt: new Date(),
      },
    });

    return this.mapRefundRequest(updated);
  }

  private mapRefundRequest(r: {
    id: string;
    orgId: string;
    parentSubscriptionId: string;
    escrowHoldId: string;
    parentUserId: string;
    type: EnrollmentRefundRequestType;
    missedLessonCount: number | null;
    totalPeriodLessons: number | null;
    requestedRefundMinor: number;
    approvedRefundMinor: number | null;
    currency: string;
    reason: string;
    status: EnrollmentRefundRequestStatus;
    stripeRefundId: string | null;
    resolutionNotes: string | null;
    resolvedAt: Date | null;
    createdAt: Date;
  }): EnrollmentRefundRequestDto {
    return {
      id: r.id,
      orgId: r.orgId,
      parentSubscriptionId: r.parentSubscriptionId,
      escrowHoldId: r.escrowHoldId,
      parentUserId: r.parentUserId,
      type: r.type,
      missedLessonCount: r.missedLessonCount,
      totalPeriodLessons: r.totalPeriodLessons,
      requestedRefundMinor: r.requestedRefundMinor,
      approvedRefundMinor: r.approvedRefundMinor,
      currency: r.currency,
      reason: r.reason,
      status: r.status,
      stripeRefundId: r.stripeRefundId,
      resolutionNotes: r.resolutionNotes,
      resolvedAt: r.resolvedAt,
      createdAt: r.createdAt,
    };
  }
}
