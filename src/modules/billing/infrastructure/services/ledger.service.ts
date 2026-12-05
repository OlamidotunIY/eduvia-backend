import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@modules/shared';
import {
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  LedgerOwnerType,
  Prisma,
  TuitionEscrowStatus,
} from '@generated/prisma/client';

export interface LedgerPostingLine {
  ownerType: LedgerOwnerType;
  ownerId: string;
  accountType: LedgerAccountType;
  direction: LedgerDirection;
  amountMinor: number;
}

export interface PostJournalParams {
  idempotencyKey: string;
  journalType: LedgerJournalType;
  currency: string;
  orgId?: string | null;
  referenceType: string;
  referenceId: string;
  description: string;
  metadata?: Record<string, unknown>;
  lines: LedgerPostingLine[];
}

export interface OrgCurrencyBalance {
  currency: string;
  escrowMinor: number;
  estimatedOrgEscrowShareMinor: number;
  availableMinor: number;
  reservedMinor: number;
  totalPaidOutMinor: number;
}

type PrismaTx = Prisma.TransactionClient;

@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Asset accounts (`stripe_clearing`) increase on DEBIT and decrease on CREDIT.
   * Liability / Revenue / Clearing-Out accounts (`fee_revenue`, `payout_clearing`,
   * `org_escrow`, `org_available`, `org_payout_reserved`) increase on CREDIT and decrease on DEBIT.
   *
   * Global invariant:
   *   stripe_clearing == fee_revenue + org_escrow + org_available + org_payout_reserved + payout_clearing
   */
  public static computeDelta(
    accountType: LedgerAccountType,
    direction: LedgerDirection,
    amountMinor: number,
  ): number {
    const isDebitNormal = accountType === LedgerAccountType.stripe_clearing;
    if (isDebitNormal) {
      return direction === LedgerDirection.debit ? amountMinor : -amountMinor;
    }
    return direction === LedgerDirection.credit ? amountMinor : -amountMinor;
  }

  public async ensureAccount(
    ownerType: LedgerOwnerType,
    ownerId: string,
    accountType: LedgerAccountType,
    currency: string,
    tx?: PrismaTx,
  ) {
    const client = tx ?? this.prisma;
    const normalizedCurrency = currency.toUpperCase();
    return client.ledgerAccount.upsert({
      where: {
        ownerType_ownerId_accountType_currency: {
          ownerType,
          ownerId,
          accountType,
          currency: normalizedCurrency,
        },
      },
      create: {
        id: randomUUID(),
        ownerType,
        ownerId,
        accountType,
        currency: normalizedCurrency,
        balanceMinor: 0,
      },
      update: {},
    });
  }

  /**
   * Atomically posts a balanced double-entry journal.
   * Throws if SUM(debits) !== SUM(credits) or any amountMinor <= 0.
   * Idempotent by `idempotencyKey`.
   */
  public async postJournal(params: PostJournalParams, existingTx?: PrismaTx) {
    if (!params.lines || params.lines.length < 2) {
      throw new BadRequestException(
        'Double-entry journal requires at least 2 posting lines.',
      );
    }

    let debitTotal = 0;
    let creditTotal = 0;

    for (const line of params.lines) {
      if (!Number.isInteger(line.amountMinor) || line.amountMinor <= 0) {
        throw new BadRequestException(
          `Ledger line amountMinor must be a positive integer (received ${line.amountMinor}).`,
        );
      }
      if (line.direction === LedgerDirection.debit) {
        debitTotal += line.amountMinor;
      } else {
        creditTotal += line.amountMinor;
      }
    }

    if (debitTotal !== creditTotal) {
      throw new BadRequestException(
        `Unbalanced double-entry journal (${params.idempotencyKey}): debits=${debitTotal} !== credits=${creditTotal}.`,
      );
    }

    const currency = params.currency.toUpperCase();

    const execute = async (tx: PrismaTx) => {
      const existing = await tx.ledgerJournal.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
        include: { entries: true },
      });
      if (existing) {
        return existing;
      }

      const journal = await tx.ledgerJournal.create({
        data: {
          id: randomUUID(),
          idempotencyKey: params.idempotencyKey,
          journalType: params.journalType,
          currency,
          orgId: params.orgId ?? null,
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          description: params.description,
          metadata: (params.metadata ?? undefined) as
            | Prisma.InputJsonValue
            | undefined,
        },
      });

      const createdEntries = [];
      for (const line of params.lines) {
        const account = await this.ensureAccount(
          line.ownerType,
          line.ownerId,
          line.accountType,
          currency,
          tx,
        );
        const delta = LedgerService.computeDelta(
          line.accountType,
          line.direction,
          line.amountMinor,
        );
        const updatedAccount = await tx.ledgerAccount.update({
          where: { id: account.id },
          data: {
            balanceMinor: { increment: delta },
          },
        });

        const entry = await tx.ledgerEntry.create({
          data: {
            id: randomUUID(),
            journalId: journal.id,
            accountId: account.id,
            direction: line.direction,
            amountMinor: line.amountMinor,
            balanceAfterMinor: updatedAccount.balanceMinor,
          },
        });
        createdEntries.push(entry);
      }

      return { ...journal, entries: createdEntries };
    };

    if (existingTx) {
      return execute(existingTx);
    }
    return this.prisma.$transaction((tx) => execute(tx));
  }

  /**
   * 1. Parent pays tuition -> 100% of grossAmountMinor goes into `org_escrow`
   * until the billing period completes (`periodEnd`). Neither Eduvia nor the org
   * recognizes revenue until settlement, so mid-period refunds incur 0% platform fee.
   */
  public async recordTuitionEscrow(params: {
    orgId: string;
    parentSubscriptionId?: string | null;
    paymentTransactionId: string;
    stripePaymentIntentId?: string | null;
    grossAmountMinor: number;
    currency: string;
    appliedPlatformFeeBps: number;
    totalPeriodLessons: number;
    periodStart: Date;
    periodEnd: Date;
    description?: string;
  }) {
    if (params.grossAmountMinor <= 0) return null;
    const currency = params.currency.toUpperCase();

    return this.prisma.$transaction(async (tx) => {
      const existingHold = await tx.tuitionEscrowHold.findUnique({
        where: { paymentTransactionId: params.paymentTransactionId },
      });
      if (existingHold) {
        return existingHold;
      }

      await this.postJournal(
        {
          idempotencyKey: `tuition_escrow_${params.paymentTransactionId}`,
          journalType: LedgerJournalType.tuition_escrowed,
          currency,
          orgId: params.orgId,
          referenceType: 'payment_transaction',
          referenceId: params.paymentTransactionId,
          description:
            params.description ??
            `Tuition payment held in billing-period escrow until ${params.periodEnd.toISOString().slice(0, 10)}`,
          metadata: {
            parentSubscriptionId: params.parentSubscriptionId ?? null,
            appliedPlatformFeeBps: params.appliedPlatformFeeBps,
            periodEnd: params.periodEnd.toISOString(),
          },
          lines: [
            {
              ownerType: LedgerOwnerType.platform,
              ownerId: 'platform',
              accountType: LedgerAccountType.stripe_clearing,
              direction: LedgerDirection.debit,
              amountMinor: params.grossAmountMinor,
            },
            {
              ownerType: LedgerOwnerType.organization,
              ownerId: params.orgId,
              accountType: LedgerAccountType.org_escrow,
              direction: LedgerDirection.credit,
              amountMinor: params.grossAmountMinor,
            },
          ],
        },
        tx,
      );

      return tx.tuitionEscrowHold.create({
        data: {
          id: randomUUID(),
          orgId: params.orgId,
          parentSubscriptionId: params.parentSubscriptionId ?? null,
          paymentTransactionId: params.paymentTransactionId,
          stripePaymentIntentId: params.stripePaymentIntentId ?? null,
          currency,
          grossAmountMinor: params.grossAmountMinor,
          refundedAmountMinor: 0,
          appliedPlatformFeeBps: params.appliedPlatformFeeBps,
          totalPeriodLessons: Math.max(1, params.totalPeriodLessons || 8),
          periodStart: params.periodStart,
          periodEnd: params.periodEnd,
          status: TuitionEscrowStatus.holding,
        },
      });
    });
  }

  /**
   * 2. Mid-period refund (missed lessons or cancellation while held in escrow).
   * Deducts directly from `org_escrow` -> `stripe_clearing`.
   * Zero platform fee is taken on the refunded amount.
   */
  public async recordEscrowRefund(params: {
    escrowHoldId: string;
    refundAmountMinor: number;
    refundReferenceId: string;
    reason?: string;
    settleRemainingImmediately?: boolean;
  }) {
    if (params.refundAmountMinor <= 0) {
      throw new BadRequestException('Refund amount must be greater than zero.');
    }

    return this.prisma.$transaction(async (tx) => {
      const hold = await tx.tuitionEscrowHold.findUnique({
        where: { id: params.escrowHoldId },
      });
      if (!hold) {
        throw new BadRequestException(
          `Escrow hold '${params.escrowHoldId}' not found.`,
        );
      }

      const remainingEscrow = hold.grossAmountMinor - hold.refundedAmountMinor;
      if (params.refundAmountMinor > remainingEscrow) {
        throw new BadRequestException(
          `Refund amount (${params.refundAmountMinor}) exceeds remaining escrow (${remainingEscrow}).`,
        );
      }

      if (
        hold.status === TuitionEscrowStatus.holding ||
        hold.status === TuitionEscrowStatus.disputed
      ) {
        await this.postJournal(
          {
            idempotencyKey: `escrow_refund_${params.refundReferenceId}`,
            journalType: LedgerJournalType.escrow_refunded,
            currency: hold.currency,
            orgId: hold.orgId,
            referenceType: 'refund',
            referenceId: params.refundReferenceId,
            description:
              params.reason ??
              `Prorated refund issued from billing-period escrow (0% platform fee on refunded amount)`,
            metadata: { escrowHoldId: hold.id },
            lines: [
              {
                ownerType: LedgerOwnerType.organization,
                ownerId: hold.orgId,
                accountType: LedgerAccountType.org_escrow,
                direction: LedgerDirection.debit,
                amountMinor: params.refundAmountMinor,
              },
              {
                ownerType: LedgerOwnerType.platform,
                ownerId: 'platform',
                accountType: LedgerAccountType.stripe_clearing,
                direction: LedgerDirection.credit,
                amountMinor: params.refundAmountMinor,
              },
            ],
          },
          tx,
        );

        const newRefunded = hold.refundedAmountMinor + params.refundAmountMinor;
        const newRemaining = hold.grossAmountMinor - newRefunded;

        const updatedHold = await tx.tuitionEscrowHold.update({
          where: { id: hold.id },
          data: {
            refundedAmountMinor: newRefunded,
            status:
              newRemaining === 0
                ? TuitionEscrowStatus.fully_refunded
                : hold.status === TuitionEscrowStatus.disputed
                  ? TuitionEscrowStatus.holding
                  : hold.status,
            ...(newRemaining === 0 ? { settledAt: new Date() } : {}),
          },
        });

        if (params.settleRemainingImmediately && newRemaining > 0) {
          return this.settleEscrowHoldInTx(updatedHold.id, tx);
        }
        return updatedHold;
      }

      // Post-settlement refund: reverse proportionally from fee_revenue + org_available
      const platformFeeReversal = Math.round(
        (params.refundAmountMinor * hold.appliedPlatformFeeBps) / 10000,
      );
      const orgReversal = params.refundAmountMinor - platformFeeReversal;
      const lines: LedgerPostingLine[] = [];
      if (platformFeeReversal > 0) {
        lines.push({
          ownerType: LedgerOwnerType.platform,
          ownerId: 'platform',
          accountType: LedgerAccountType.fee_revenue,
          direction: LedgerDirection.debit,
          amountMinor: platformFeeReversal,
        });
      }
      if (orgReversal > 0) {
        lines.push({
          ownerType: LedgerOwnerType.organization,
          ownerId: hold.orgId,
          accountType: LedgerAccountType.org_available,
          direction: LedgerDirection.debit,
          amountMinor: orgReversal,
        });
      }
      lines.push({
        ownerType: LedgerOwnerType.platform,
        ownerId: 'platform',
        accountType: LedgerAccountType.stripe_clearing,
        direction: LedgerDirection.credit,
        amountMinor: params.refundAmountMinor,
      });

      await this.postJournal(
        {
          idempotencyKey: `post_settlement_refund_${params.refundReferenceId}`,
          journalType: LedgerJournalType.post_settlement_refund,
          currency: hold.currency,
          orgId: hold.orgId,
          referenceType: 'refund',
          referenceId: params.refundReferenceId,
          description:
            params.reason ??
            `Post-settlement refund (proportional fee + org balance reversal)`,
          metadata: {
            escrowHoldId: hold.id,
            platformFeeReversal,
            orgReversal,
          },
          lines,
        },
        tx,
      );

      const newRefunded = hold.refundedAmountMinor + params.refundAmountMinor;
      return tx.tuitionEscrowHold.update({
        where: { id: hold.id },
        data: {
          refundedAmountMinor: newRefunded,
          status:
            newRefunded >= hold.grossAmountMinor
              ? TuitionEscrowStatus.fully_refunded
              : hold.status,
        },
      });
    });
  }

  /**
   * 3. Month-end settlement (or immediate settlement on mid-period cancel).
   * Splits ONLY the remaining un-refunded balance between Eduvia (`fee_revenue`)
   * and the organization (`org_available`).
   */
  public async settleEscrowHold(escrowHoldId: string) {
    return this.prisma.$transaction((tx) =>
      this.settleEscrowHoldInTx(escrowHoldId, tx),
    );
  }

  private async settleEscrowHoldInTx(escrowHoldId: string, tx: PrismaTx) {
    const hold = await tx.tuitionEscrowHold.findUnique({
      where: { id: escrowHoldId },
    });
    if (!hold) return null;
    if (
      hold.status === TuitionEscrowStatus.settled ||
      hold.status === TuitionEscrowStatus.fully_refunded
    ) {
      return hold;
    }

    const retainedMinor = Math.max(
      0,
      hold.grossAmountMinor - hold.refundedAmountMinor,
    );
    if (retainedMinor === 0) {
      return tx.tuitionEscrowHold.update({
        where: { id: hold.id },
        data: {
          status: TuitionEscrowStatus.fully_refunded,
          platformFeeSettledMinor: 0,
          orgNetSettledMinor: 0,
          settledAt: new Date(),
        },
      });
    }

    const platformFeeMinor = Math.round(
      (retainedMinor * hold.appliedPlatformFeeBps) / 10000,
    );
    const orgNetMinor = retainedMinor - platformFeeMinor;

    const lines: LedgerPostingLine[] = [
      {
        ownerType: LedgerOwnerType.organization,
        ownerId: hold.orgId,
        accountType: LedgerAccountType.org_escrow,
        direction: LedgerDirection.debit,
        amountMinor: retainedMinor,
      },
    ];
    if (platformFeeMinor > 0) {
      lines.push({
        ownerType: LedgerOwnerType.platform,
        ownerId: 'platform',
        accountType: LedgerAccountType.fee_revenue,
        direction: LedgerDirection.credit,
        amountMinor: platformFeeMinor,
      });
    }
    if (orgNetMinor > 0) {
      lines.push({
        ownerType: LedgerOwnerType.organization,
        ownerId: hold.orgId,
        accountType: LedgerAccountType.org_available,
        direction: LedgerDirection.credit,
        amountMinor: orgNetMinor,
      });
    }

    await this.postJournal(
      {
        idempotencyKey: `period_settle_${hold.id}`,
        journalType: LedgerJournalType.period_settled,
        currency: hold.currency,
        orgId: hold.orgId,
        referenceType: 'tuition_escrow_hold',
        referenceId: hold.id,
        description: `Billing period settled: ${retainedMinor} retained (${platformFeeMinor} platform fee, ${orgNetMinor} organization net)`,
        metadata: {
          escrowHoldId: hold.id,
          grossAmountMinor: hold.grossAmountMinor,
          refundedAmountMinor: hold.refundedAmountMinor,
          appliedPlatformFeeBps: hold.appliedPlatformFeeBps,
          platformFeeMinor,
          orgNetMinor,
        },
        lines,
      },
      tx,
    );

    return tx.tuitionEscrowHold.update({
      where: { id: hold.id },
      data: {
        status: TuitionEscrowStatus.settled,
        platformFeeSettledMinor: platformFeeMinor,
        orgNetSettledMinor: orgNetMinor,
        settledAt: new Date(),
      },
    });
  }

  /**
   * Settles all matured `holding` escrow records whose `periodEnd <= now`.
   * Disputed holds (`status === 'disputed'`) are intentionally skipped until resolved.
   */
  public async settleMaturedEscrowHolds(orgId?: string): Promise<number> {
    const matured = await this.prisma.tuitionEscrowHold.findMany({
      where: {
        ...(orgId ? { orgId } : {}),
        status: TuitionEscrowStatus.holding,
        periodEnd: { lte: new Date() },
      },
      select: { id: true },
      take: 100,
    });

    let count = 0;
    for (const row of matured) {
      try {
        await this.settleEscrowHold(row.id);
        count += 1;
      } catch (err) {
        this.logger.error(
          `Failed settling escrow hold ${row.id}: ${(err as Error).message}`,
        );
      }
    }
    return count;
  }

  /**
   * Returns per-currency balances for an organization.
   */
  public async getOrgBalances(orgId: string): Promise<OrgCurrencyBalance[]> {
    const [accounts, activeHolds, paidPayouts] = await Promise.all([
      this.prisma.ledgerAccount.findMany({
        where: {
          ownerType: LedgerOwnerType.organization,
          ownerId: orgId,
        },
      }),
      this.prisma.tuitionEscrowHold.findMany({
        where: {
          orgId,
          status: {
            in: [TuitionEscrowStatus.holding, TuitionEscrowStatus.disputed],
          },
        },
      }),
      this.prisma.orgPayoutRequest.groupBy({
        by: ['currency'],
        where: {
          orgId,
          status: 'paid',
        },
        _sum: { amountMinor: true },
      }),
    ]);

    const byCurrency = new Map<string, OrgCurrencyBalance>();
    const getOrCreate = (currency: string): OrgCurrencyBalance => {
      const code = currency.toUpperCase();
      let entry = byCurrency.get(code);
      if (!entry) {
        entry = {
          currency: code,
          escrowMinor: 0,
          estimatedOrgEscrowShareMinor: 0,
          availableMinor: 0,
          reservedMinor: 0,
          totalPaidOutMinor: 0,
        };
        byCurrency.set(code, entry);
      }
      return entry;
    };

    for (const acc of accounts) {
      const row = getOrCreate(acc.currency);
      if (acc.accountType === LedgerAccountType.org_escrow) {
        row.escrowMinor = acc.balanceMinor;
      } else if (acc.accountType === LedgerAccountType.org_available) {
        row.availableMinor = acc.balanceMinor;
      } else if (acc.accountType === LedgerAccountType.org_payout_reserved) {
        row.reservedMinor = acc.balanceMinor;
      }
    }

    for (const hold of activeHolds) {
      const row = getOrCreate(hold.currency);
      const remaining = Math.max(
        0,
        hold.grossAmountMinor - hold.refundedAmountMinor,
      );
      const estFee = Math.round(
        (remaining * hold.appliedPlatformFeeBps) / 10000,
      );
      row.estimatedOrgEscrowShareMinor += remaining - estFee;
    }

    for (const paid of paidPayouts) {
      const row = getOrCreate(paid.currency);
      row.totalPaidOutMinor = paid._sum.amountMinor ?? 0;
    }

    return Array.from(byCurrency.values());
  }
}
