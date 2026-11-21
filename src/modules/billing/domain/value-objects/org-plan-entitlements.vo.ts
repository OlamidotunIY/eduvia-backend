import { OrgPlanEntitlementsDto } from '@modules/shared';
import { OrgPlanTier } from './billing-enums.vo';

export const ORG_PLAN_ENTITLEMENTS: Record<OrgPlanTier, OrgPlanEntitlementsDto> =
  {
    [OrgPlanTier.free]: {
      planTier: OrgPlanTier.free,
      aiFeaturesEnabled: false,
      monthlyAiTokenLimit: 0,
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
