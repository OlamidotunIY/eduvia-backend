import { OrgPlanEntitlementsDto } from '@modules/shared';
import { EnrollmentAcquisitionSource, OrgPlanTier } from './billing-enums.vo';

export const ADVANCED_BOARD_FEATURES = [
  'smart_ink',
  'math_step_suggestions',
  'interactive_graphing',
  'ai_board_import',
] as const;

export interface PlatformFeatureDefinition {
  lookupKey: string;
  name: string;
}

/**
 * Canonical Stripe Entitlement Feature definitions attached to Stripe Products
 * and persisted in `platform_plans.feature_keys` for UI & API feature gating.
 */
export const PLATFORM_FEATURE_DEFINITIONS: readonly PlatformFeatureDefinition[] = [
  { lookupKey: 'ai_basic_qa', name: 'Basic AI Command Center Q&A' },
  { lookupKey: 'ai_orchestration', name: 'AI Orchestration & Multi-Step Workflows' },
  { lookupKey: 'ai_assisted_teaching', name: 'AI-Assisted Live Teaching' },
  { lookupKey: 'ai_lesson_plans', name: 'AI Lesson Plan Generator' },
  { lookupKey: 'advanced_board_suite', name: 'Advanced Whiteboard (Smart Ink & Graphing)' },
  { lookupKey: 'org_analytics', name: 'Organization Analytics & Reporting' },
  { lookupKey: 'custom_branding', name: 'Custom Academy Branding' },
  { lookupKey: 'direct_parent_invites', name: 'Direct Parent Invitations' },
  { lookupKey: 'high_tier_ai_models', name: 'High-Tier Reasoning AI Models' },
  { lookupKey: 'enterprise_custom_limits', name: 'Custom Limits & Dedicated SLA' },
] as const;

export function deriveFeatureKeysFromEntitlements(
  entitlements: OrgPlanEntitlementsDto,
): string[] {
  const keys: string[] = [];
  if (entitlements.aiFeaturesEnabled) keys.push('ai_basic_qa');
  if (entitlements.aiOrchestrationEnabled) keys.push('ai_orchestration');
  if (entitlements.aiAssistedTeachingEnabled) keys.push('ai_assisted_teaching');
  if (entitlements.aiLessonPlansEnabled) keys.push('ai_lesson_plans');
  if (entitlements.advancedBoardEnabled) keys.push('advanced_board_suite');
  if (entitlements.analyticsEnabled) keys.push('org_analytics');
  if (entitlements.customBrandingEnabled) keys.push('custom_branding');
  if (entitlements.directParentInviteEnabled) keys.push('direct_parent_invites');
  if (entitlements.maxAiModelTier === 'high') keys.push('high_tier_ai_models');
  if (entitlements.planTier === OrgPlanTier.enterprise) {
    keys.push('enterprise_custom_limits');
  }
  return keys;
}

export const ORG_PLAN_ENTITLEMENTS: Record<OrgPlanTier, OrgPlanEntitlementsDto> = {
  [OrgPlanTier.free]: {
    planTier: OrgPlanTier.free,
    aiFeaturesEnabled: true,
    aiOrchestrationEnabled: false,
    aiAssistedTeachingEnabled: false,
    aiLessonPlansEnabled: false,
    advancedBoardEnabled: false,
    advancedBoardFeatures: [],
    monthlyAiTokenLimit: 10_000,
    maxAiModelTier: 'low',
    maxTeachers: 2,
    maxEnrolledStudents: 15,
    maxClassrooms: 3,
    maxStudentsPerClassroom: 15,
    maxSubjects: 2,
    maxSupportedCountries: 1,
    analyticsEnabled: false,
    customBrandingEnabled: false,
    directParentInviteEnabled: true,
    marketplaceFeePercent: 30,
    directInviteFeePercent: 10,
  },
  [OrgPlanTier.starter]: {
    planTier: OrgPlanTier.starter,
    aiFeaturesEnabled: true,
    aiOrchestrationEnabled: true,
    aiAssistedTeachingEnabled: true,
    aiLessonPlansEnabled: true,
    advancedBoardEnabled: true,
    advancedBoardFeatures: [...ADVANCED_BOARD_FEATURES],
    monthlyAiTokenLimit: 300_000,
    maxAiModelTier: 'medium',
    maxTeachers: 10,
    maxEnrolledStudents: 100,
    maxClassrooms: 20,
    maxStudentsPerClassroom: 40,
    maxSubjects: 10,
    maxSupportedCountries: 3,
    analyticsEnabled: true,
    customBrandingEnabled: false,
    directParentInviteEnabled: true,
    marketplaceFeePercent: 20,
    directInviteFeePercent: 10,
  },
  [OrgPlanTier.professional]: {
    planTier: OrgPlanTier.professional,
    aiFeaturesEnabled: true,
    aiOrchestrationEnabled: true,
    aiAssistedTeachingEnabled: true,
    aiLessonPlansEnabled: true,
    advancedBoardEnabled: true,
    advancedBoardFeatures: [...ADVANCED_BOARD_FEATURES],
    monthlyAiTokenLimit: 1_500_000,
    maxAiModelTier: 'high',
    maxTeachers: 50,
    maxEnrolledStudents: 500,
    maxClassrooms: 150,
    maxStudentsPerClassroom: 100,
    maxSubjects: 30,
    maxSupportedCountries: 15,
    analyticsEnabled: true,
    customBrandingEnabled: true,
    directParentInviteEnabled: true,
    marketplaceFeePercent: 20,
    directInviteFeePercent: 10,
  },
  [OrgPlanTier.enterprise]: {
    planTier: OrgPlanTier.enterprise,
    aiFeaturesEnabled: true,
    aiOrchestrationEnabled: true,
    aiAssistedTeachingEnabled: true,
    aiLessonPlansEnabled: true,
    advancedBoardEnabled: true,
    advancedBoardFeatures: [...ADVANCED_BOARD_FEATURES],
    monthlyAiTokenLimit: 6_000_000,
    maxAiModelTier: 'high',
    maxTeachers: null,
    maxEnrolledStudents: null,
    maxClassrooms: null,
    maxStudentsPerClassroom: null,
    maxSubjects: null,
    maxSupportedCountries: null,
    analyticsEnabled: true,
    customBrandingEnabled: true,
    directParentInviteEnabled: true,
    marketplaceFeePercent: 20,
    directInviteFeePercent: 0,
  },
};

export interface OrgPlanCatalogItem extends OrgPlanEntitlementsDto {
  name: string;
  tagline: string;
  monthlyPriceUsd: number | null;
  yearlyPriceUsd: number | null;
  yearlyDiscountPercent: number;
  marketplaceFeeBps: number;
  directInviteFeeBps: number;
  popular: boolean;
  features: string[];
}

export const ORG_PLAN_CATALOG: Record<OrgPlanTier, OrgPlanCatalogItem> = {
  [OrgPlanTier.free]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.free],
    name: 'Free',
    tagline: 'Essential classroom tools and basic Command Center Q&A.',
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    yearlyDiscountPercent: 0,
    marketplaceFeeBps: 3000,
    directInviteFeeBps: 1000,
    popular: false,
    features: [
      '10,000 basic AI Q&A tokens / month (no AI orchestration)',
      'Core whiteboard & live classroom tools',
      'Up to 2 teachers, 15 enrolled students & 2 subjects',
      '1 supported country',
      '30% Marketplace split fee · 10% Direct Invite split fee',
    ],
  },
  [OrgPlanTier.starter]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.starter],
    name: 'Starter',
    tagline: 'AI orchestration, advanced math board, and AI lesson planning for growing academies.',
    monthlyPriceUsd: 30,
    yearlyPriceUsd: 288,
    yearlyDiscountPercent: 20,
    marketplaceFeeBps: 2000,
    directInviteFeeBps: 1000,
    popular: false,
    features: [
      '300,000 AI tokens / month + AI orchestration',
      'AI-assisted teaching & AI lesson plans',
      'Advanced board: Smart Ink, math step suggestions & interactive graphing',
      'Up to 10 teachers, 100 enrolled students, 10 subjects & 3 countries',
      'Organization analytics & reporting',
      'Reduced 20% Marketplace split fee · 10% Direct Invite split fee',
    ],
  },
  [OrgPlanTier.professional]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.professional],
    name: 'Professional',
    tagline: 'High-tier reasoning models, custom branding, and scale for multi-region academies.',
    monthlyPriceUsd: 80,
    yearlyPriceUsd: 768,
    yearlyDiscountPercent: 20,
    marketplaceFeeBps: 2000,
    directInviteFeeBps: 1000,
    popular: true,
    features: [
      '1,500,000 AI tokens / month + high-tier reasoning models',
      'Full AI orchestration, AI-assisted teaching & AI lesson plans',
      'Full advanced board suite (Smart Ink, step solver, graphing & sliders)',
      'Up to 50 teachers, 500 enrolled students, 30 subjects & 15 countries',
      'Custom organization branding & analytics',
      '20% Marketplace split fee · 10% Direct Invite split fee',
    ],
  },
  [OrgPlanTier.enterprise]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.enterprise],
    name: 'Enterprise',
    tagline: 'Tailored limits, custom fee structure, and dedicated capacity for large institutions.',
    monthlyPriceUsd: null,
    yearlyPriceUsd: null,
    yearlyDiscountPercent: 0,
    marketplaceFeeBps: 2000,
    directInviteFeeBps: 0,
    popular: false,
    features: [
      'Custom AI token pool (6,000,000+ / month) & priority routing',
      'All AI orchestration, AI lesson plans & advanced board tools',
      'Custom teacher, student, classroom, subject & global country limits',
      'Negotiable Marketplace split fee · 0% Direct Invite split fee option',
      'Dedicated onboarding & custom SLA',
    ],
  },
};

export const AI_TOKEN_TOP_UP_PACKS: Record<
  string,
  { id: string; label: string; tokens: number; priceUsdCents: number }
> = {
  pack_250k: {
    id: 'pack_250k',
    label: '250K AI Tokens',
    tokens: 250_000,
    priceUsdCents: 500,
  },
  pack_1m: {
    id: 'pack_1m',
    label: '1M AI Tokens',
    tokens: 1_000_000,
    priceUsdCents: 1800,
  },
  pack_5m: {
    id: 'pack_5m',
    label: '5M AI Tokens',
    tokens: 5_000_000,
    priceUsdCents: 7500,
  },
};

export function getOrgPlanEntitlements(
  tier: OrgPlanTier | string,
): OrgPlanEntitlementsDto {
  return (
    ORG_PLAN_ENTITLEMENTS[tier as OrgPlanTier] ??
    ORG_PLAN_ENTITLEMENTS[OrgPlanTier.free]
  );
}

export interface CustomFeeOverrides {
  customMarketplaceFeeBps?: number | null;
  customDirectInviteFeeBps?: number | null;
}

export function resolvePlatformFeeBps(
  tier: OrgPlanTier | string,
  source: EnrollmentAcquisitionSource,
  overrides?: CustomFeeOverrides,
): number {
  if (source === EnrollmentAcquisitionSource.direct_invite) {
    if (
      overrides?.customDirectInviteFeeBps !== undefined &&
      overrides?.customDirectInviteFeeBps !== null
    ) {
      return Math.max(0, Math.min(10_000, overrides.customDirectInviteFeeBps));
    }
    const catalog =
      ORG_PLAN_CATALOG[tier as OrgPlanTier] ?? ORG_PLAN_CATALOG[OrgPlanTier.free];
    return catalog.directInviteFeeBps;
  }

  if (
    overrides?.customMarketplaceFeeBps !== undefined &&
    overrides?.customMarketplaceFeeBps !== null
  ) {
    return Math.max(0, Math.min(10_000, overrides.customMarketplaceFeeBps));
  }

  const catalog =
    ORG_PLAN_CATALOG[tier as OrgPlanTier] ?? ORG_PLAN_CATALOG[OrgPlanTier.free];
  return catalog.marketplaceFeeBps;
}

export function resolveEffectiveEntitlements(
  tier: OrgPlanTier | string,
  customOverride?: Partial<OrgPlanEntitlementsDto> | null,
  feeOverrides?: CustomFeeOverrides,
): OrgPlanEntitlementsDto {
  const base = getOrgPlanEntitlements(tier);
  const merged: OrgPlanEntitlementsDto = customOverride
    ? { ...base, ...customOverride, planTier: base.planTier }
    : { ...base };

  const marketplaceBps = resolvePlatformFeeBps(
    tier,
    EnrollmentAcquisitionSource.marketplace,
    feeOverrides,
  );
  const directInviteBps = resolvePlatformFeeBps(
    tier,
    EnrollmentAcquisitionSource.direct_invite,
    feeOverrides,
  );

  return {
    ...merged,
    marketplaceFeePercent: marketplaceBps / 100,
    directInviteFeePercent: directInviteBps / 100,
  };
}
