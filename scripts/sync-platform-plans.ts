import 'dotenv/config';
import Stripe from 'stripe';
import { PrismaClient, OrgPlanTier, Prisma } from '../src/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { ORG_PLAN_CATALOG } from '../src/modules/billing/domain/value-objects/org-plan-entitlements.vo';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to sync platform plans.');
  }

  const parsed = new URL(databaseUrl);
  const adapter = new PrismaMariaDb({
    host: parsed.hostname,
    port: Number(parsed.port || 3306),
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: decodeURIComponent(parsed.pathname.slice(1)),
    allowPublicKeyRetrieval: true,
    connectTimeout: 10_000,
  });
  const prisma = new PrismaClient({ adapter });

  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const stripe = secretKey ? new Stripe(secretKey) : null;

  try {
    const tiers = Object.values(ORG_PLAN_CATALOG);

    for (const item of tiers) {
      const tierEnum = item.planTier as OrgPlanTier;
      const existing = await prisma.platformPlan.findUnique({
        where: { tier: tierEnum },
      });

      let stripeProductId = existing?.stripeProductId ?? null;
      let stripeMonthlyPriceId = existing?.stripeMonthlyPriceId ?? null;
      let stripeYearlyPriceId = existing?.stripeYearlyPriceId ?? null;

      if (stripe && item.monthlyPriceUsd && item.monthlyPriceUsd > 0) {
        if (!stripeProductId) {
          const product = await stripe.products.create(
            {
              name: `Eduvia ${item.name}`,
              description: item.tagline,
              metadata: { planTier: item.planTier },
            },
            { idempotencyKey: `platform_plan_product_${item.planTier}` },
          );
          stripeProductId = product.id;
        }

        if (!stripeMonthlyPriceId) {
          const monthly = await stripe.prices.create(
            {
              product: stripeProductId,
              unit_amount: item.monthlyPriceUsd * 100,
              currency: 'usd',
              recurring: { interval: 'month' },
              metadata: { planTier: item.planTier, cycle: 'monthly' },
            },
            { idempotencyKey: `platform_plan_monthly_${item.planTier}_${item.monthlyPriceUsd}` },
          );
          stripeMonthlyPriceId = monthly.id;
        }

        if (!stripeYearlyPriceId && item.yearlyPriceUsd && item.yearlyPriceUsd > 0) {
          const yearly = await stripe.prices.create(
            {
              product: stripeProductId,
              unit_amount: item.yearlyPriceUsd * 100,
              currency: 'usd',
              recurring: { interval: 'year' },
              metadata: { planTier: item.planTier, cycle: 'yearly' },
            },
            { idempotencyKey: `platform_plan_yearly_${item.planTier}_${item.yearlyPriceUsd}` },
          );
          stripeYearlyPriceId = yearly.id;
        }
      }

      const entitlementsPayload = {
        planTier: item.planTier,
        aiFeaturesEnabled: item.aiFeaturesEnabled,
        aiOrchestrationEnabled: item.aiOrchestrationEnabled,
        aiAssistedTeachingEnabled: item.aiAssistedTeachingEnabled,
        aiLessonPlansEnabled: item.aiLessonPlansEnabled,
        advancedBoardEnabled: item.advancedBoardEnabled,
        advancedBoardFeatures: item.advancedBoardFeatures,
        monthlyAiTokenLimit: item.monthlyAiTokenLimit,
        maxAiModelTier: item.maxAiModelTier,
        maxTeachers: item.maxTeachers,
        maxEnrolledStudents: item.maxEnrolledStudents,
        maxClassrooms: item.maxClassrooms,
        maxStudentsPerClassroom: item.maxStudentsPerClassroom,
        maxSubjects: item.maxSubjects,
        maxSupportedCountries: item.maxSupportedCountries,
        analyticsEnabled: item.analyticsEnabled,
        customBrandingEnabled: item.customBrandingEnabled,
        directParentInviteEnabled: item.directParentInviteEnabled,
        marketplaceFeePercent: item.marketplaceFeePercent,
        directInviteFeePercent: item.directInviteFeePercent,
      };

      await prisma.platformPlan.upsert({
        where: { tier: tierEnum },
        create: {
          id: `plan_${item.planTier}`,
          tier: tierEnum,
          name: item.name,
          tagline: item.tagline,
          monthlyPriceAmount:
            item.monthlyPriceUsd !== null ? item.monthlyPriceUsd * 100 : null,
          yearlyPriceAmount:
            item.yearlyPriceUsd !== null ? item.yearlyPriceUsd * 100 : null,
          yearlyDiscountPercent: item.yearlyDiscountPercent,
          currency: 'USD',
          stripeProductId,
          stripeMonthlyPriceId,
          stripeYearlyPriceId,
          marketplaceFeeBps: item.marketplaceFeeBps,
          directInviteFeeBps: item.directInviteFeeBps,
          entitlements: entitlementsPayload as unknown as Prisma.InputJsonValue,
          features: item.features as unknown as Prisma.InputJsonValue,
          popular: item.popular,
          isActive: true,
        },
        update: {
          name: item.name,
          tagline: item.tagline,
          monthlyPriceAmount:
            item.monthlyPriceUsd !== null ? item.monthlyPriceUsd * 100 : null,
          yearlyPriceAmount:
            item.yearlyPriceUsd !== null ? item.yearlyPriceUsd * 100 : null,
          yearlyDiscountPercent: item.yearlyDiscountPercent,
          stripeProductId,
          stripeMonthlyPriceId,
          stripeYearlyPriceId,
          marketplaceFeeBps: item.marketplaceFeeBps,
          directInviteFeeBps: item.directInviteFeeBps,
          entitlements: entitlementsPayload as unknown as Prisma.InputJsonValue,
          features: item.features as unknown as Prisma.InputJsonValue,
          popular: item.popular,
        },
      });

      console.log(`Synced platform plan: ${item.planTier}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
