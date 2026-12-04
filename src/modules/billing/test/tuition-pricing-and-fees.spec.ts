import {
  BillingInterval,
  calculateEnrollmentPrice,
  EnrollmentAcquisitionSource,
  OrgPlanTier,
  resolveEffectiveEntitlements,
  resolvePlatformFeeBps,
} from '../domain';

describe('Weekly Tuition Pricing Engine & Platform Split Fees', () => {
  it('computes base 2 lessons/week (8/month) and +1/week (+4/month) pro-rata accurately', () => {
    const baseOnly = calculateEnrollmentPrice({
      basePriceMinor: 10_000, // $100/mo
      baseLessonsPerWeek: 2,
      billingInterval: BillingInterval.monthly,
      extraLessonsPerWeek: 0,
      maxExtraLessonsPerWeek: 3,
      allowExtraLessons: true,
      selectedFormat: 'group',
      defaultFormat: 'group',
      allowOneOnOneUpgrade: true,
      oneOnOneUpgradeAmountMinor: 3_000,
    });

    expect(baseOnly.weeksPerInterval).toBe(4);
    expect(baseOnly.baseLessonsPerInterval).toBe(8);
    expect(baseOnly.pricePerLessonMinor).toBe(1_250);
    expect(baseOnly.totalLessonsPerWeek).toBe(2);
    expect(baseOnly.totalLessonsPerInterval).toBe(8);
    expect(baseOnly.totalPriceMinor).toBe(10_000);

    const threePerWeek = calculateEnrollmentPrice({
      basePriceMinor: 10_000,
      baseLessonsPerWeek: 2,
      billingInterval: BillingInterval.monthly,
      extraLessonsPerWeek: 1, // 3/week = +4 lessons/month
      maxExtraLessonsPerWeek: 3,
      allowExtraLessons: true,
      selectedFormat: 'one_on_one',
      defaultFormat: 'group',
      allowOneOnOneUpgrade: true,
      oneOnOneUpgradeAmountMinor: 3_000, // +$30
    });

    expect(threePerWeek.extraLessonsPerInterval).toBe(4);
    expect(threePerWeek.totalLessonsPerWeek).toBe(3);
    expect(threePerWeek.totalLessonsPerInterval).toBe(12);
    expect(threePerWeek.extraLessonsCostMinor).toBe(5_000);
    expect(threePerWeek.formatUpgradeCostMinor).toBe(3_000);
    expect(threePerWeek.totalPriceMinor).toBe(18_000);
  });

  it('rejects 1-on-1 upgrade when disabled on a group plan', () => {
    expect(() =>
      calculateEnrollmentPrice({
        basePriceMinor: 8_000,
        baseLessonsPerWeek: 2,
        billingInterval: BillingInterval.monthly,
        extraLessonsPerWeek: 0,
        maxExtraLessonsPerWeek: 2,
        allowExtraLessons: true,
        selectedFormat: 'one_on_one',
        defaultFormat: 'group',
        allowOneOnOneUpgrade: false,
        oneOnOneUpgradeAmountMinor: 0,
      }),
    ).toThrow('1-on-1 format upgrade is not available');
  });

  it('resolves platform split fees across Free, Starter, Professional, and Enterprise overrides', () => {
    expect(
      resolvePlatformFeeBps(OrgPlanTier.free, EnrollmentAcquisitionSource.marketplace),
    ).toBe(3000);
    expect(
      resolvePlatformFeeBps(OrgPlanTier.free, EnrollmentAcquisitionSource.direct_invite),
    ).toBe(1000);
    expect(
      resolvePlatformFeeBps(OrgPlanTier.starter, EnrollmentAcquisitionSource.marketplace),
    ).toBe(2000);
    expect(
      resolvePlatformFeeBps(OrgPlanTier.professional, EnrollmentAcquisitionSource.marketplace),
    ).toBe(2000);
    expect(
      resolvePlatformFeeBps(OrgPlanTier.enterprise, EnrollmentAcquisitionSource.direct_invite),
    ).toBe(0);
    expect(
      resolvePlatformFeeBps(
        OrgPlanTier.enterprise,
        EnrollmentAcquisitionSource.marketplace,
        { customMarketplaceFeeBps: 1500 },
      ),
    ).toBe(1500);
  });

  it('gates AI orchestration, AI lesson plans, and advanced board to paid tiers only', () => {
    const free = resolveEffectiveEntitlements(OrgPlanTier.free);
    expect(free.monthlyAiTokenLimit).toBe(10_000);
    expect(free.aiOrchestrationEnabled).toBe(false);
    expect(free.aiLessonPlansEnabled).toBe(false);
    expect(free.advancedBoardEnabled).toBe(false);
    expect(free.maxSupportedCountries).toBe(1);

    const starter = resolveEffectiveEntitlements(OrgPlanTier.starter);
    expect(starter.aiOrchestrationEnabled).toBe(true);
    expect(starter.aiLessonPlansEnabled).toBe(true);
    expect(starter.advancedBoardEnabled).toBe(true);
    expect(starter.marketplaceFeePercent).toBe(20);
  });
});
