import { PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@generated/prisma/client';
import { v4 as uuidv4 } from 'uuid';
import {
  getOrgPlanEntitlements,
  IOrgAiTokenBalanceRepository,
  OrgAiTokenBalanceSnapshot,
  OrgAiTokenTransactionRecord,
  OrgPlanTier,
} from '../../../domain';

@Injectable()
export class PrismaOrgAiTokenBalanceRepository
  implements IOrgAiTokenBalanceRepository
{
  constructor(private readonly prisma: PrismaService) {}

  private currentMonthKey(): string {
    const now = new Date();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${now.getUTCFullYear()}-${month}`;
  }

  private toSnapshot(record: {
    orgId: string;
    billingPeriodMonth: string;
    monthlyLimit: number;
    monthlyUsed: number;
    purchasedBalance: number;
  }): OrgAiTokenBalanceSnapshot {
    const monthlyRemaining = Math.max(
      0,
      record.monthlyLimit - record.monthlyUsed,
    );
    return {
      orgId: record.orgId,
      billingPeriodMonth: record.billingPeriodMonth,
      monthlyLimit: record.monthlyLimit,
      monthlyUsed: record.monthlyUsed,
      purchasedBalance: record.purchasedBalance,
      tokensRemaining: monthlyRemaining + Math.max(0, record.purchasedBalance),
    };
  }

  public async findOrInitByOrg(
    orgId: string,
    planTier: OrgPlanTier,
  ): Promise<OrgAiTokenBalanceSnapshot> {
    const month = this.currentMonthKey();
    const entitlements = getOrgPlanEntitlements(planTier);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.orgAiTokenBalance.findUnique({
        where: { orgId },
      });

      if (!existing) {
        const created = await tx.orgAiTokenBalance.create({
          data: {
            id: uuidv4(),
            orgId,
            billingPeriodMonth: month,
            monthlyLimit: entitlements.monthlyAiTokenLimit,
            monthlyUsed: 0,
            purchasedBalance: 0,
          },
        });
        if (entitlements.monthlyAiTokenLimit > 0) {
          await tx.orgAiTokenTransaction.create({
            data: {
              id: uuidv4(),
              orgId,
              type: 'allocation_reset' as any,
              delta: entitlements.monthlyAiTokenLimit,
              balanceAfter: entitlements.monthlyAiTokenLimit,
              metadata: { planTier, billingPeriodMonth: month },
            },
          });
        }
        return this.toSnapshot(created);
      }

      if (existing.billingPeriodMonth !== month) {
        const rolled = await tx.orgAiTokenBalance.update({
          where: { orgId },
          data: {
            billingPeriodMonth: month,
            monthlyLimit: entitlements.monthlyAiTokenLimit,
            monthlyUsed: 0,
          },
        });
        await tx.orgAiTokenTransaction.create({
          data: {
            id: uuidv4(),
            orgId,
            type: 'allocation_reset' as any,
            delta: entitlements.monthlyAiTokenLimit,
            balanceAfter:
              entitlements.monthlyAiTokenLimit + rolled.purchasedBalance,
            metadata: { planTier, billingPeriodMonth: month },
          },
        });
        return this.toSnapshot(rolled);
      }

      return this.toSnapshot(existing);
    });
  }

  public async syncPlanLimit(
    orgId: string,
    planTier: OrgPlanTier,
  ): Promise<OrgAiTokenBalanceSnapshot> {
    const month = this.currentMonthKey();
    const entitlements = getOrgPlanEntitlements(planTier);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.orgAiTokenBalance.findUnique({
        where: { orgId },
      });
      const updated = await tx.orgAiTokenBalance.upsert({
        where: { orgId },
        create: {
          id: uuidv4(),
          orgId,
          billingPeriodMonth: month,
          monthlyLimit: entitlements.monthlyAiTokenLimit,
          monthlyUsed: 0,
          purchasedBalance: 0,
        },
        update: {
          billingPeriodMonth: month,
          monthlyLimit: entitlements.monthlyAiTokenLimit,
          monthlyUsed: current?.billingPeriodMonth === month ? current.monthlyUsed : 0,
        },
      });

      const snapshot = this.toSnapshot(updated);
      await tx.orgAiTokenTransaction.create({
        data: {
          id: uuidv4(),
          orgId,
          type: 'plan_upgrade_adjustment' as any,
          delta:
            entitlements.monthlyAiTokenLimit - (current?.monthlyLimit ?? 0),
          balanceAfter: snapshot.tokensRemaining,
          metadata: { planTier, billingPeriodMonth: month },
        },
      });
      return snapshot;
    });
  }

  public async addPurchasedTokens(
    orgId: string,
    planTier: OrgPlanTier,
    tokens: number,
    metadata?: Record<string, any>,
  ): Promise<OrgAiTokenBalanceSnapshot> {
    await this.findOrInitByOrg(orgId, planTier);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.orgAiTokenBalance.update({
        where: { orgId },
        data: {
          purchasedBalance: { increment: tokens },
        },
      });
      const snapshot = this.toSnapshot(updated);
      await tx.orgAiTokenTransaction.create({
        data: {
          id: uuidv4(),
          orgId,
          type: 'top_up_purchase' as any,
          delta: tokens,
          balanceAfter: snapshot.tokensRemaining,
          metadata: metadata
            ? (metadata as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        },
      });
      return snapshot;
    });
  }

  public async consumeTokens(
    orgId: string,
    planTier: OrgPlanTier,
    tokens: number,
    correlationId?: string,
    metadata?: Record<string, any>,
  ): Promise<OrgAiTokenBalanceSnapshot> {
    const safeTokens = Math.max(0, Math.floor(tokens));
    const current = await this.findOrInitByOrg(orgId, planTier);
    if (safeTokens === 0) {
      return current;
    }

    return this.prisma.$transaction(async (tx) => {
      const record = await tx.orgAiTokenBalance.findUniqueOrThrow({
        where: { orgId },
      });
      const monthlyAvailable = Math.max(
        0,
        record.monthlyLimit - record.monthlyUsed,
      );
      const fromMonthly = Math.min(monthlyAvailable, safeTokens);
      const spillover = safeTokens - fromMonthly;
      const fromPurchased = Math.min(record.purchasedBalance, spillover);

      const updated = await tx.orgAiTokenBalance.update({
        where: { orgId },
        data: {
          monthlyUsed: record.monthlyUsed + fromMonthly,
          purchasedBalance: Math.max(0, record.purchasedBalance - fromPurchased),
        },
      });

      const snapshot = this.toSnapshot(updated);
      await tx.orgAiTokenTransaction.create({
        data: {
          id: uuidv4(),
          orgId,
          type: 'ai_usage' as any,
          delta: -safeTokens,
          balanceAfter: snapshot.tokensRemaining,
          correlationId: correlationId ?? null,
          metadata: metadata
            ? (metadata as Prisma.InputJsonValue)
            : Prisma.JsonNull,
        },
      });
      return snapshot;
    });
  }

  public async findTransactionsByOrg(
    orgId: string,
    limit = 30,
  ): Promise<OrgAiTokenTransactionRecord[]> {
    const records = await this.prisma.orgAiTokenTransaction.findMany({
      where: { orgId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return records.map((r) => ({
      id: r.id,
      orgId: r.orgId,
      type: r.type,
      delta: r.delta,
      balanceAfter: r.balanceAfter,
      correlationId: r.correlationId,
      metadata:
        typeof r.metadata === 'object' && r.metadata !== null
          ? (r.metadata as Record<string, any>)
          : null,
      createdAt: r.createdAt,
    }));
  }
}
