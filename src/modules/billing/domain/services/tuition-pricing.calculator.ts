import { BusinessRuleViolationError } from '@modules/shared/domain';
import { BillingInterval, TuitionClassFormat } from '../value-objects';

export function getWeeksPerInterval(interval: BillingInterval): number {
  switch (interval) {
    case BillingInterval.monthly:
      return 4;
    case BillingInterval.quarterly:
      return 12;
    case BillingInterval.annually:
      return 48;
    default:
      return 4;
  }
}

export interface CalculateEnrollmentPriceParams {
  basePriceMinor: number;
  baseLessonsPerWeek: number;
  billingInterval: BillingInterval;
  extraLessonsPerWeek: number;
  maxExtraLessonsPerWeek: number;
  allowExtraLessons: boolean;
  selectedFormat: TuitionClassFormat;
  defaultFormat: TuitionClassFormat;
  allowOneOnOneUpgrade: boolean;
  oneOnOneUpgradeAmountMinor: number;
}

export interface EnrollmentPriceBreakdown {
  weeksPerInterval: number;
  baseLessonsPerInterval: number;
  extraLessonsPerInterval: number;
  totalLessonsPerWeek: number;
  totalLessonsPerInterval: number;
  pricePerLessonMinor: number;
  extraLessonsCostMinor: number;
  formatUpgradeCostMinor: number;
  totalPriceMinor: number;
}

export function calculateEnrollmentPrice(
  params: CalculateEnrollmentPriceParams,
): EnrollmentPriceBreakdown {
  if (params.basePriceMinor <= 0) {
    throw new BusinessRuleViolationError('Base tuition price must be greater than zero.');
  }
  if (!Number.isInteger(params.baseLessonsPerWeek) || params.baseLessonsPerWeek < 1) {
    throw new BusinessRuleViolationError('Base lessons per week must be at least 1.');
  }
  if (!Number.isInteger(params.extraLessonsPerWeek) || params.extraLessonsPerWeek < 0) {
    throw new BusinessRuleViolationError('Extra lessons per week must be a non-negative integer.');
  }
  if (params.extraLessonsPerWeek > 0 && !params.allowExtraLessons) {
    throw new BusinessRuleViolationError('This tuition plan does not allow extra weekly lessons.');
  }
  if (params.extraLessonsPerWeek > params.maxExtraLessonsPerWeek) {
    throw new BusinessRuleViolationError(
      `Extra lessons per week cannot exceed ${params.maxExtraLessonsPerWeek}.`,
    );
  }
  if (
    params.selectedFormat === 'one_on_one' &&
    params.defaultFormat !== 'one_on_one' &&
    !params.allowOneOnOneUpgrade
  ) {
    throw new BusinessRuleViolationError('1-on-1 format upgrade is not available for this plan.');
  }

  const weeksPerInterval = getWeeksPerInterval(params.billingInterval);
  const baseLessonsPerInterval = params.baseLessonsPerWeek * weeksPerInterval;
  const extraLessonsPerInterval = params.extraLessonsPerWeek * weeksPerInterval;
  const totalLessonsPerWeek = params.baseLessonsPerWeek + params.extraLessonsPerWeek;
  const totalLessonsPerInterval = baseLessonsPerInterval + extraLessonsPerInterval;

  const exactPricePerLesson = params.basePriceMinor / baseLessonsPerInterval;
  const pricePerLessonMinor = Math.round(exactPricePerLesson);
  const extraLessonsCostMinor =
    extraLessonsPerInterval > 0
      ? Math.round(exactPricePerLesson * extraLessonsPerInterval)
      : 0;

  const formatUpgradeCostMinor =
    params.selectedFormat === 'one_on_one' && params.defaultFormat !== 'one_on_one'
      ? Math.max(0, params.oneOnOneUpgradeAmountMinor)
      : 0;

  const totalPriceMinor =
    params.basePriceMinor + extraLessonsCostMinor + formatUpgradeCostMinor;

  return {
    weeksPerInterval,
    baseLessonsPerInterval,
    extraLessonsPerInterval,
    totalLessonsPerWeek,
    totalLessonsPerInterval,
    pricePerLessonMinor,
    extraLessonsCostMinor,
    formatUpgradeCostMinor,
    totalPriceMinor,
  };
}
