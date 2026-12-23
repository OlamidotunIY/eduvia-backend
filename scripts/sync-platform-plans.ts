import 'dotenv/config';
import Stripe from 'stripe';
import { v7 as uuidv7 } from 'uuid';
import { PrismaClient, OrgPlanTier, Prisma } from '../src/generated/prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import {
  AI_TOKEN_TOP_UP_PACKS,
  deriveFeatureKeysFromEntitlements,
  ORG_PLAN_CATALOG,
  PLATFORM_FEATURE_DEFINITIONS,
} from '../src/modules/billing/domain/value-objects/org-plan-entitlements.vo';
import { isForceSeedEnabled } from './lib/seed-run-tracker';

const PLATFORM_PLANS_SEED_KEY = 'platform-plans-sync-v1';

async function ensureStripeEntitlementFeatures(
  stripe: Stripe,
): Promise<Map<string, string>> {
  const featureIdByKey = new Map<string, string>();
  const existing = await stripe.entitlements.features.list({ limit: 100 });
  for (const feat of existing.data) {
    if (feat.lookup_key) {
      featureIdByKey.set(feat.lookup_key, feat.id);
    }
  }

  for (const def of PLATFORM_FEATURE_DEFINITIONS) {
    if (!featureIdByKey.has(def.lookupKey)) {
      const created = await stripe.entitlements.features.create(
        {
          name: def.name,
          lookup_key: def.lookupKey,
        },
        { idempotencyKey: `entitlement_feature_${def.lookupKey}` },
      );
      featureIdByKey.set(def.lookupKey, created.id);
      console.log(`Created Stripe entitlement feature: ${def.lookupKey} (${created.id})`);
    }
  }

  return featureIdByKey;
}

async function attachProductFeatures(
  stripe: Stripe,
  productId: string,
  featureKeys: string[],
  featureIdByKey: Map<string, string>,
): Promise<void> {
  const attached = await stripe.products.listFeatures(productId, { limit: 100 });
  const attachedIds = new Set(
    attached.data.map((pf) => pf.entitlement_feature.id),
  );

  for (const key of featureKeys) {
    const featureId = featureIdByKey.get(key);
    if (!featureId || attachedIds.has(featureId)) continue;
    await stripe.products.createFeature(
      productId,
      { entitlement_feature: featureId },
      { idempotencyKey: `product_feature_${productId}_${key}` },
    );
    console.log(`Attached feature '${key}' to Stripe product ${productId}`);
  }
}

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
    const force = isForceSeedEnabled();
    if (!force) {
      const existingRun = await prisma.platformSeedRun.findUnique({
        where: { key: PLATFORM_PLANS_SEED_KEY },
      });
      if (existingRun) {
        console.log(
          `Platform plans seed "${PLATFORM_PLANS_SEED_KEY}" already recorded; skipping (set SEED_FORCE=true to re-run).`,
        );
        return;
      }

      const expectedPlans = Object.values(ORG_PLAN_CATALOG).length;
      const expectedPacks = Object.values(AI_TOKEN_TOP_UP_PACKS).length;
      const [planCount, packCount] = await Promise.all([
        prisma.platformPlan.count(),
        prisma.aiTokenPack.count(),
      ]);
      const paidTiersWithoutStripe = secretKey
        ? Object.values(ORG_PLAN_CATALOG).filter((p) => (p.monthlyPriceUsd ?? 0) > 0).length -
          (await prisma.platformPlan.count({
            where: { monthlyPriceAmount: { gt: 0 }, stripeMonthlyPriceId: { not: null } },
          }))
        : 0;

      if (planCount >= expectedPlans && packCount >= expectedPacks && paidTiersWithoutStripe <= 0) {
        await prisma.platformSeedRun.upsert({
          where: { key: PLATFORM_PLANS_SEED_KEY },
          create: { id: uuidv7(), key: PLATFORM_PLANS_SEED_KEY },
          update: { completedAt: new Date() },
        });
        console.log(
          `Platform plans (${planCount}) and AI token packs (${packCount}) already synced; recorded "${PLATFORM_PLANS_SEED_KEY}" and skipping.`,
        );
        return;
      }
    }

    const featureIdByKey = stripe
      ? await ensureStripeEntitlementFeatures(stripe)
      : new Map<string, string>();

    const tiers = Object.values(ORG_PLAN_CATALOG);

    for (let idx = 0; idx < tiers.length; idx++) {
      const item = tiers[idx];
      const tierEnum = item.planTier as OrgPlanTier;
      const featureKeys = deriveFeatureKeysFromEntitlements(item);
      const marketingFeatures = item.features.slice(0, 15).map((name) => ({
        name: name.slice(0, 80),
      }));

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
              marketing_features: marketingFeatures,
              metadata: { planTier: item.planTier },
            },
            { idempotencyKey: `platform_plan_product_${item.planTier}` },
          );
          stripeProductId = product.id;
        } else {
          await stripe.products.update(stripeProductId, {
            name: `Eduvia ${item.name}`,
            description: item.tagline,
            marketing_features: marketingFeatures,
            metadata: { planTier: item.planTier },
          });
        }

        await attachProductFeatures(
          stripe,
          stripeProductId,
          featureKeys,
          featureIdByKey,
        );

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
          featureKeys: featureKeys as unknown as Prisma.InputJsonValue,
          sortOrder: idx,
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
          featureKeys: featureKeys as unknown as Prisma.InputJsonValue,
          sortOrder: idx,
          popular: item.popular,
        },
      });

      console.log(`Synced platform plan: ${item.planTier} (${featureKeys.length} entitlement features)`);
    }

    // Sync AI Token Top-Up Packs into DB + Stripe one-time Products/Prices
    const packs = Object.values(AI_TOKEN_TOP_UP_PACKS);
    for (let idx = 0; idx < packs.length; idx++) {
      const pack = packs[idx];
      const existingPack = await prisma.aiTokenPack.findUnique({
        where: { id: pack.id },
      });

      let stripeProductId = existingPack?.stripeProductId ?? null;
      let stripePriceId = existingPack?.stripePriceId ?? null;

      if (stripe) {
        if (!stripeProductId) {
          const prod = await stripe.products.create(
            {
              name: `Eduvia ${pack.label}`,
              description: `One-time top-up of ${pack.tokens.toLocaleString()} AI tokens for Eduvia academies.`,
              metadata: { aiTokenPackId: pack.id, tokens: String(pack.tokens) },
            },
            { idempotencyKey: `ai_token_pack_product_${pack.id}` },
          );
          stripeProductId = prod.id;
        }
        if (!stripePriceId) {
          const price = await stripe.prices.create(
            {
              product: stripeProductId,
              unit_amount: pack.priceUsdCents,
              currency: 'usd',
              metadata: { aiTokenPackId: pack.id, tokens: String(pack.tokens) },
            },
            { idempotencyKey: `ai_token_pack_price_${pack.id}_${pack.priceUsdCents}` },
          );
          stripePriceId = price.id;
        }
      }

      await prisma.aiTokenPack.upsert({
        where: { id: pack.id },
        create: {
          id: pack.id,
          label: pack.label,
          tokens: pack.tokens,
          priceUsdCents: pack.priceUsdCents,
          stripeProductId,
          stripePriceId,
          sortOrder: idx,
          isActive: true,
        },
        update: {
          label: pack.label,
          tokens: pack.tokens,
          priceUsdCents: pack.priceUsdCents,
          stripeProductId,
          stripePriceId,
          sortOrder: idx,
          isActive: true,
        },
      });

      console.log(`Synced AI token pack: ${pack.id}`);
    }

    await prisma.platformSeedRun.upsert({
      where: { key: PLATFORM_PLANS_SEED_KEY },
      create: { id: uuidv7(), key: PLATFORM_PLANS_SEED_KEY },
      update: { completedAt: new Date() },
    });
    console.log(`Recorded seed run "${PLATFORM_PLANS_SEED_KEY}".`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
