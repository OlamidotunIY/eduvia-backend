import type { PrismaService } from '@modules/shared';
import type {
  SupportedCountryDTO,
  SupportedJurisdictionDTO,
} from '../dto/supported-country.dto';

const COUNTRY_META: Record<string, { name: string; region: string; currency: string }> = {
  CA: { name: 'Canada', region: 'North America', currency: 'CAD' },
  GB: { name: 'United Kingdom', region: 'Europe', currency: 'GBP' },
  US: { name: 'United States', region: 'North America', currency: 'USD' },
  NG: { name: 'Nigeria', region: 'Africa', currency: 'NGN' },
  GH: { name: 'Ghana', region: 'Africa', currency: 'GHS' },
  KE: { name: 'Kenya', region: 'Africa', currency: 'KES' },
  ZA: { name: 'South Africa', region: 'Africa', currency: 'ZAR' },
  AU: { name: 'Australia', region: 'Oceania', currency: 'AUD' },
  IE: { name: 'Ireland', region: 'Europe', currency: 'EUR' },
  NZ: { name: 'New Zealand', region: 'Oceania', currency: 'NZD' },
  SG: { name: 'Singapore', region: 'Asia', currency: 'SGD' },
  IN: { name: 'India', region: 'Asia', currency: 'INR' },
};

const JURISDICTION_LABELS: Record<string, string> = {
  'CA-ON': 'Ontario',
  'CA-AB': 'Alberta',
  'CA-BC': 'British Columbia',
  'CA-QC': 'Quebec',
  'GB-ENG': 'England',
  'GB-SCT': 'Scotland',
  'GB-WLS': 'Wales',
  'GB-NIR': 'Northern Ireland',
  'US-NY': 'New York',
  'US-CA': 'California',
  'US-TX': 'Texas',
  NG: 'National (NERDC)',
  'NG-NAT': 'National (NERDC)',
};

export function getJurisdictionDisplayName(code: string): string {
  return JURISDICTION_LABELS[code.toUpperCase()] ?? code.toUpperCase();
}

/**
 * Queries active curriculum_profiles to build the authoritative platform catalog
 * of supported countries and jurisdictions.
 */
export async function loadPlatformSupportedCountries(
  prisma: PrismaService,
): Promise<SupportedCountryDTO[]> {
  const rows = await prisma.curriculumProfile.findMany({
    where: { isActive: true },
    select: { countryCode: true, jurisdictionCode: true },
  });

  const byCountry = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const countryCode = row.countryCode.trim().toUpperCase();
    const jurisdictionCode = row.jurisdictionCode.trim().toUpperCase();
    if (!countryCode || !jurisdictionCode) continue;

    let jMap = byCountry.get(countryCode);
    if (!jMap) {
      jMap = new Map<string, number>();
      byCountry.set(countryCode, jMap);
    }
    jMap.set(jurisdictionCode, (jMap.get(jurisdictionCode) ?? 0) + 1);
  }

  const countries: SupportedCountryDTO[] = [];
  for (const [countryCode, jMap] of byCountry.entries()) {
    const meta = COUNTRY_META[countryCode] ?? {
      name: countryCode,
      region: 'International',
      currency: 'USD',
    };
    const jurisdictions: SupportedJurisdictionDTO[] = Array.from(jMap.entries())
      .map(([code, activeProfileCount]) => ({
        code,
        name: getJurisdictionDisplayName(code),
        countryCode,
        activeProfileCount,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    countries.push({
      code: countryCode,
      name: meta.name,
      region: meta.region,
      currency: meta.currency,
      singleRegion: jurisdictions.length === 1,
      jurisdictions,
    });
  }

  return countries.sort((a, b) => a.name.localeCompare(b.name));
}
