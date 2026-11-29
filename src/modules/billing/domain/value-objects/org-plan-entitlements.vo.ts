import { OrgPlanEntitlementsDto } from '@modules/shared';
import { OrgPlanTier } from './billing-enums.vo';

export const ORG_PLAN_ENTITLEMENTS: Record<OrgPlanTier, OrgPlanEntitlementsDto> =
  {
    [OrgPlanTier.free]: {
      planTier: OrgPlanTier.free,
      aiFeaturesEnabled: true,
      monthlyAiTokenLimit: 10_000,
      maxAiModelTier: 'low',
      maxTeachers: 2,
      maxClassrooms: 3,
      maxStudentsPerClassroom: 15,
      analyticsEnabled: false,
      customBrandingEnabled: false,
    },
    [OrgPlanTier.starter]: {
      planTier: OrgPlanTier.starter,
      aiFeaturesEnabled: true,
      monthlyAiTokenLimit: 250_000,
      maxAiModelTier: 'medium',
      maxTeachers: 10,
      maxClassrooms: 20,
      maxStudentsPerClassroom: 40,
      analyticsEnabled: true,
      customBrandingEnabled: false,
    },
    [OrgPlanTier.professional]: {
      planTier: OrgPlanTier.professional,
      aiFeaturesEnabled: true,
      monthlyAiTokenLimit: 1_500_000,
      maxAiModelTier: 'high',
      maxTeachers: 50,
      maxClassrooms: 150,
      maxStudentsPerClassroom: 100,
      analyticsEnabled: true,
      customBrandingEnabled: true,
    },
    [OrgPlanTier.enterprise]: {
      planTier: OrgPlanTier.enterprise,
      aiFeaturesEnabled: true,
      monthlyAiTokenLimit: 6_000_000,
      maxAiModelTier: 'high',
      maxTeachers: null,
      maxClassrooms: null,
      maxStudentsPerClassroom: null,
      analyticsEnabled: true,
      customBrandingEnabled: true,
    },
  };

export interface OrgPlanCatalogItem extends OrgPlanEntitlementsDto {
  name: string;
  tagline: string;
  monthlyPriceUsd: number | null;
  yearlyPriceUsd: number | null;
  yearlyDiscountPercent: number;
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
    popular: false,
    features: [
      '10,000 AI tokens / month',
      'Low-tier AI models (Command Center Q&A)',
      'Up to 2 teachers & 3 classrooms',
      'Up to 15 students per classroom',
    ],
  },
  [OrgPlanTier.starter]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.starter],
    name: 'Starter',
    tagline: 'AI orchestration and lesson automation for growing schools.',
    monthlyPriceUsd: 19,
    yearlyPriceUsd: 182,
    yearlyDiscountPercent: 20,
    popular: false,
    features: [
      '250,000 AI tokens / month',
      'Medium-tier AI models + Ask AI drawer',
      'Up to 10 teachers & 20 classrooms',
      'Organization analytics & reporting',
    ],
  },
  [OrgPlanTier.professional]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.professional],
    name: 'Professional',
    tagline: 'Full reasoning models, custom branding, and scale.',
    monthlyPriceUsd: 49,
    yearlyPriceUsd: 470,
    yearlyDiscountPercent: 20,
    popular: true,
    features: [
      '1,500,000 AI tokens / month',
      'High-tier reasoning models + full orchestration',
      'Up to 50 teachers & 150 classrooms',
      'Custom organization branding & analytics',
    ],
  },
  [OrgPlanTier.enterprise]: {
    ...ORG_PLAN_ENTITLEMENTS[OrgPlanTier.enterprise],
    name: 'Enterprise',
    tagline: 'Dedicated capacity and unlimited scale for large institutions.',
    monthlyPriceUsd: null,
    yearlyPriceUsd: null,
    yearlyDiscountPercent: 0,
    popular: false,
    features: [
      '6,000,000+ AI tokens / month',
      'High-tier AI models & priority routing',
      'Unlimited teachers, classrooms & students',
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
