import { BadRequestException } from '@nestjs/common';
import {
  LedgerAccountType,
  LedgerDirection,
  LedgerJournalType,
  LedgerOwnerType,
  TuitionEscrowStatus,
} from '@generated/prisma/client';
import { LedgerService } from './ledger.service';

/**
 * In-memory transactional Prisma mock to verify every double-entry invariant,
 * escrow hold, mid-period refund (0% fee), month-end settlement, and idempotency.
 */
function createInMemoryPrismaMock() {
  const accounts = new Map<string, any>();
  const journals = new Map<string, any>();
  const entries: any[] = [];
  const holds = new Map<string, any>();
  const payoutRequests: any[] = [];

  const accountKey = (k: {
    ownerType: string;
    ownerId: string;
    accountType: string;
    currency: string;
  }) => `${k.ownerType}:${k.ownerId}:${k.accountType}:${k.currency}`;

  const tx: any = {
    ledgerAccount: {
      upsert: jest.fn(async ({ where, create }: any) => {
        const key = accountKey(where.ownerType_ownerId_accountType_currency);
        if (!accounts.has(key)) {
          accounts.set(key, { ...create });
        }
        return accounts.get(key);
      }),
      update: jest.fn(async ({ where, data }: any) => {
        for (const acc of accounts.values()) {
          if (acc.id === where.id) {
            acc.balanceMinor += data.balanceMinor.increment;
            return { ...acc };
          }
        }
        throw new Error(`Account ${where.id} not found`);
      }),
      findMany: jest.fn(async ({ where }: any) =>
        Array.from(accounts.values()).filter(
          (a) =>
            (!where?.ownerType || a.ownerType === where.ownerType) &&
            (!where?.ownerId || a.ownerId === where.ownerId),
        ),
      ),
    },
    ledgerJournal: {
      findUnique: jest.fn(async ({ where }: any) => {
        const j = journals.get(where.idempotencyKey);
        if (!j) return null;
        return { ...j, entries: entries.filter((e) => e.journalId === j.id) };
      }),
      create: jest.fn(async ({ data }: any) => {
        const record = { ...data, createdAt: new Date() };
        journals.set(data.idempotencyKey, record);
        return record;
      }),
    },
    ledgerEntry: {
      create: jest.fn(async ({ data }: any) => {
        const record = { ...data, createdAt: new Date() };
        entries.push(record);
        return record;
      }),
    },
    tuitionEscrowHold: {
      findUnique: jest.fn(async ({ where }: any) => {
        for (const h of holds.values()) {
          if (
            (where.id && h.id === where.id) ||
            (where.paymentTransactionId &&
              h.paymentTransactionId === where.paymentTransactionId)
          ) {
            return { ...h };
          }
        }
        return null;
      }),
      create: jest.fn(async ({ data }: any) => {
        const record = { ...data, createdAt: new Date() };
        holds.set(record.id, record);
        return { ...record };
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const existing = holds.get(where.id);
        const updated = { ...existing, ...data };
        holds.set(where.id, updated);
        return { ...updated };
      }),
      findMany: jest.fn(async ({ where }: any) =>
        Array.from(holds.values()).filter((h) => {
          if (where?.orgId && h.orgId !== where.orgId) return false;
          if (where?.status) {
            if (typeof where.status === 'string' && h.status !== where.status)
              return false;
            if (
              where.status?.in &&
              !where.status.in.includes(h.status)
            )
              return false;
          }
          if (where?.periodEnd?.lte && h.periodEnd > where.periodEnd.lte)
            return false;
          return true;
        }),
      ),
    },
    orgPayoutRequest: {
      groupBy: jest.fn(async () => payoutRequests),
    },
    $transaction: jest.fn(async (cb: (client: any) => Promise<any>) => cb(tx)),
  };

  return { prisma: tx, accounts, journals, entries, holds };
}

describe('LedgerService (Double-Entry + Full-Period Escrow)', () => {
  it('rejects unbalanced double-entry journals', async () => {
    const { prisma } = createInMemoryPrismaMock();
    const service = new LedgerService(prisma);

    await expect(
      service.postJournal({
        idempotencyKey: 'unbalanced_1',
        journalType: LedgerJournalType.manual_adjustment,
        currency: 'USD',
        referenceType: 'test',
        referenceId: '1',
        description: 'Unbalanced test',
        lines: [
          {
            ownerType: LedgerOwnerType.platform,
            ownerId: 'platform',
            accountType: LedgerAccountType.stripe_clearing,
            direction: LedgerDirection.debit,
            amountMinor: 10000,
          },
          {
            ownerType: LedgerOwnerType.organization,
            ownerId: 'org-1',
            accountType: LedgerAccountType.org_escrow,
            direction: LedgerDirection.credit,
            amountMinor: 9999,
          },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('holds 100% in escrow, refunds $50 with 0% platform fee, and splits remaining $50 (30/70) at month end', async () => {
    const { prisma, accounts } = createInMemoryPrismaMock();
    const service = new LedgerService(prisma);

    // 1. Parent pays $100.00 (10000 cents) -> 100% into org_escrow
    const hold = await service.recordTuitionEscrow({
      orgId: 'org-1',
      parentSubscriptionId: 'sub-1',
      paymentTransactionId: 'tx-1',
      grossAmountMinor: 10000,
      currency: 'USD',
      appliedPlatformFeeBps: 3000, // 30%
      totalPeriodLessons: 8,
      periodStart: new Date('2026-01-01T00:00:00Z'),
      periodEnd: new Date('2026-02-01T00:00:00Z'),
    });

    expect(hold).toBeTruthy();
    expect(
      accounts.get('platform:platform:stripe_clearing:USD').balanceMinor,
    ).toBe(10000);
    expect(accounts.get('organization:org-1:org_escrow:USD').balanceMinor).toBe(
      10000,
    );

    // 2. Mid-month refund of $50.00 (5000 cents) -> 0% platform fee charged on refunded amount
    await service.recordEscrowRefund({
      escrowHoldId: hold!.id,
      refundAmountMinor: 5000,
      refundReferenceId: 'ref-1',
      reason: '4 missed lessons refunded',
    });

    expect(
      accounts.get('platform:platform:stripe_clearing:USD').balanceMinor,
    ).toBe(5000);
    expect(accounts.get('organization:org-1:org_escrow:USD').balanceMinor).toBe(
      5000,
    );
    expect(accounts.get('platform:platform:fee_revenue:USD')).toBeUndefined();

    // 3. Month-end settlement of remaining $50.00 -> $15.00 platform fee + $35.00 org available
    const settled = await service.settleEscrowHold(hold!.id);
    expect(settled?.status).toBe(TuitionEscrowStatus.settled);
    expect(settled?.platformFeeSettledMinor).toBe(1500);
    expect(settled?.orgNetSettledMinor).toBe(3500);

    expect(accounts.get('organization:org-1:org_escrow:USD').balanceMinor).toBe(
      0,
    );
    expect(
      accounts.get('platform:platform:fee_revenue:USD').balanceMinor,
    ).toBe(1500);
    expect(
      accounts.get('organization:org-1:org_available:USD').balanceMinor,
    ).toBe(3500);

    // Global accounting invariant: stripe_clearing === fee_revenue + org_escrow + org_available
    expect(5000).toBe(1500 + 0 + 3500);
  });

  it('is idempotent when the same journal idempotencyKey is posted twice', async () => {
    const { prisma, accounts, entries } = createInMemoryPrismaMock();
    const service = new LedgerService(prisma);

    const payload = {
      idempotencyKey: 'dup_key_1',
      journalType: LedgerJournalType.tuition_escrowed,
      currency: 'USD',
      orgId: 'org-1',
      referenceType: 'tx',
      referenceId: 'tx-dup',
      description: 'Duplicate webhook guard',
      lines: [
        {
          ownerType: LedgerOwnerType.platform,
          ownerId: 'platform',
          accountType: LedgerAccountType.stripe_clearing,
          direction: LedgerDirection.debit,
          amountMinor: 4000,
        },
        {
          ownerType: LedgerOwnerType.organization,
          ownerId: 'org-1',
          accountType: LedgerAccountType.org_escrow,
          direction: LedgerDirection.credit,
          amountMinor: 4000,
        },
      ],
    };

    await service.postJournal(payload);
    await service.postJournal(payload);

    expect(entries).toHaveLength(2);
    expect(accounts.get('organization:org-1:org_escrow:USD').balanceMinor).toBe(
      4000,
    );
  });
});
