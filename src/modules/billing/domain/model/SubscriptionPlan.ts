import { AggregateRoot, BusinessRuleViolationError } from '@modules/shared/domain';
import {
  BillingInterval,
  PlanDiscountId,
  SubscriptionPlanId,
  TuitionClassFormat,
} from '../value-objects';
import { PlanDiscount } from '../entities/plan-discount.entity';
import { SubscriptionPlanCreatedEvent } from '../events';
import { getWeeksPerInterval } from '../services/tuition-pricing.calculator';

export interface SubscriptionPlanProps {
  id: SubscriptionPlanId;
  orgId: string;
  subjectId: string | null;
  appliesToAllSubjects: boolean;
  subjectIds: string[];
  name: string;
  description: string | null;
  priceAmount: number;
  currency: string;
  billingInterval: BillingInterval;
  lessonsPerWeek: number;
  lessonsPerInterval: number;
  defaultFormat: TuitionClassFormat;
  allowOneOnOneUpgrade: boolean;
  oneOnOneUpgradeAmount: number;
  allowExtraLessons: boolean;
  maxExtraLessonsPerWeek: number;
  isActive: boolean;
  stripeProductId: string | null;
  stripePriceId: string | null;
  paypalPlanId: string | null;
  discounts: PlanDiscount[];
  createdAt: Date;
  updatedAt: Date;
}

export class SubscriptionPlan extends AggregateRoot<SubscriptionPlanId> {
  private _orgId: string;
  private _subjectId: string | null;
  private _appliesToAllSubjects: boolean;
  private _subjectIds: string[];
  private _name: string;
  private _description: string | null;
  private _priceAmount: number;
  private _currency: string;
  private _billingInterval: BillingInterval;
  private _lessonsPerWeek: number;
  private _lessonsPerInterval: number;
  private _defaultFormat: TuitionClassFormat;
  private _allowOneOnOneUpgrade: boolean;
  private _oneOnOneUpgradeAmount: number;
  private _allowExtraLessons: boolean;
  private _maxExtraLessonsPerWeek: number;
  private _isActive: boolean;
  private _stripeProductId: string | null;
  private _stripePriceId: string | null;
  private _paypalPlanId: string | null;
  private _discounts: PlanDiscount[];
  private _createdAt: Date;
  private _updatedAt: Date;

  protected constructor(props: SubscriptionPlanProps) {
    super(props.id);
    this._orgId = props.orgId;
    this._subjectId = props.subjectId;
    this._appliesToAllSubjects = props.appliesToAllSubjects;
    this._subjectIds = [...props.subjectIds];
    this._name = props.name;
    this._description = props.description;
    this._priceAmount = props.priceAmount;
    this._currency = props.currency;
    this._billingInterval = props.billingInterval;
    this._lessonsPerWeek = props.lessonsPerWeek;
    this._lessonsPerInterval = props.lessonsPerInterval;
    this._defaultFormat = props.defaultFormat;
    this._allowOneOnOneUpgrade = props.allowOneOnOneUpgrade;
    this._oneOnOneUpgradeAmount = props.oneOnOneUpgradeAmount;
    this._allowExtraLessons = props.allowExtraLessons;
    this._maxExtraLessonsPerWeek = props.maxExtraLessonsPerWeek;
    this._isActive = props.isActive;
    this._stripeProductId = props.stripeProductId;
    this._stripePriceId = props.stripePriceId;
    this._paypalPlanId = props.paypalPlanId;
    this._discounts = [...props.discounts];
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = new Date(props.updatedAt);
  }

  public static create(props: {
    id?: SubscriptionPlanId;
    orgId: string;
    subjectId?: string | null;
    appliesToAllSubjects?: boolean;
    subjectIds?: string[];
    name: string;
    description?: string | null;
    priceAmount: number;
    currency: string;
    billingInterval: BillingInterval;
    lessonsPerWeek?: number;
    lessonsPerInterval?: number;
    defaultFormat?: TuitionClassFormat;
    allowOneOnOneUpgrade?: boolean;
    oneOnOneUpgradeAmount?: number;
    allowExtraLessons?: boolean;
    maxExtraLessonsPerWeek?: number;
    stripeProductId?: string | null;
    stripePriceId?: string | null;
    paypalPlanId?: string | null;
    correlationId?: string;
  }): SubscriptionPlan {
    if (props.priceAmount <= 0) {
      throw new BusinessRuleViolationError('Plan price must be greater than zero.');
    }
    if (!props.name || props.name.trim().length === 0) {
      throw new BusinessRuleViolationError('Plan name is required.');
    }

    const weeks = getWeeksPerInterval(props.billingInterval);
    const lessonsPerWeek =
      props.lessonsPerWeek ??
      (props.lessonsPerInterval ? Math.max(1, Math.round(props.lessonsPerInterval / weeks)) : 2);
    const lessonsPerInterval = props.lessonsPerInterval ?? lessonsPerWeek * weeks;

    if (lessonsPerWeek < 1 || lessonsPerInterval < 1) {
      throw new BusinessRuleViolationError('Lessons per week must be at least 1.');
    }

    const appliesToAllSubjects = Boolean(props.appliesToAllSubjects);
    const normalizedSubjectIds = appliesToAllSubjects
      ? []
      : Array.from(
          new Set(
            [...(props.subjectIds ?? []), ...(props.subjectId ? [props.subjectId] : [])].filter(
              Boolean,
            ),
          ),
        );

    if (!appliesToAllSubjects && normalizedSubjectIds.length === 0) {
      throw new BusinessRuleViolationError(
        'Subject-specific plans must specify at least one subject.',
      );
    }

    const planId = props.id ?? SubscriptionPlanId.create();
    const now = new Date();
    const legacySubjectId = appliesToAllSubjects ? null : (normalizedSubjectIds[0] ?? null);

    const plan = new SubscriptionPlan({
      id: planId,
      orgId: props.orgId,
      subjectId: legacySubjectId,
      appliesToAllSubjects,
      subjectIds: normalizedSubjectIds,
      name: props.name.trim(),
      description: props.description ?? null,
      priceAmount: props.priceAmount,
      currency: props.currency.toUpperCase(),
      billingInterval: props.billingInterval,
      lessonsPerWeek,
      lessonsPerInterval,
      defaultFormat: props.defaultFormat ?? 'group',
      allowOneOnOneUpgrade: Boolean(props.allowOneOnOneUpgrade),
      oneOnOneUpgradeAmount: Math.max(0, props.oneOnOneUpgradeAmount ?? 0),
      allowExtraLessons: props.allowExtraLessons ?? true,
      maxExtraLessonsPerWeek: Math.max(0, props.maxExtraLessonsPerWeek ?? 3),
      isActive: true,
      stripeProductId: props.stripeProductId ?? null,
      stripePriceId: props.stripePriceId ?? null,
      paypalPlanId: props.paypalPlanId ?? null,
      discounts: [],
      createdAt: now,
      updatedAt: now,
    });

    plan.addDomainEvent(
      new SubscriptionPlanCreatedEvent(
        planId.value,
        new SubscriptionPlanCreatedEvent.Payload(
          planId.value,
          props.orgId,
          legacySubjectId,
          plan.name,
          props.priceAmount,
          plan.currency,
          props.billingInterval,
          lessonsPerInterval,
        ),
        props.correlationId ?? planId.value,
      ),
    );

    return plan;
  }

  public static reconstitute(props: SubscriptionPlanProps): SubscriptionPlan {
    return new SubscriptionPlan(props);
  }

  public get orgId(): string {
    return this._orgId;
  }

  public get subjectId(): string | null {
    return this._subjectId;
  }

  public get appliesToAllSubjects(): boolean {
    return this._appliesToAllSubjects;
  }

  public get subjectIds(): string[] {
    return [...this._subjectIds];
  }

  public get name(): string {
    return this._name;
  }

  public get description(): string | null {
    return this._description;
  }

  public get priceAmount(): number {
    return this._priceAmount;
  }

  public get currency(): string {
    return this._currency;
  }

  public get billingInterval(): BillingInterval {
    return this._billingInterval;
  }

  public get lessonsPerWeek(): number {
    return this._lessonsPerWeek;
  }

  public get lessonsPerInterval(): number {
    return this._lessonsPerInterval;
  }

  public get pricePerLesson(): number {
    return this._lessonsPerInterval > 0
      ? Math.round(this._priceAmount / this._lessonsPerInterval)
      : this._priceAmount;
  }

  public get defaultFormat(): TuitionClassFormat {
    return this._defaultFormat;
  }

  public get allowOneOnOneUpgrade(): boolean {
    return this._allowOneOnOneUpgrade;
  }

  public get oneOnOneUpgradeAmount(): number {
    return this._oneOnOneUpgradeAmount;
  }

  public get allowExtraLessons(): boolean {
    return this._allowExtraLessons;
  }

  public get maxExtraLessonsPerWeek(): number {
    return this._maxExtraLessonsPerWeek;
  }

  public get isActive(): boolean {
    return this._isActive;
  }

  public get stripeProductId(): string | null {
    return this._stripeProductId;
  }

  public get stripePriceId(): string | null {
    return this._stripePriceId;
  }

  public get paypalPlanId(): string | null {
    return this._paypalPlanId;
  }

  public get discounts(): ReadonlyArray<PlanDiscount> {
    return [...this._discounts];
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  public coversSubject(subjectId: string): boolean {
    if (this._appliesToAllSubjects) return true;
    return this._subjectIds.includes(subjectId) || this._subjectId === subjectId;
  }

  public updateDetails(params: {
    name?: string;
    description?: string | null;
    priceAmount?: number;
    currency?: string;
    billingInterval?: BillingInterval;
    lessonsPerWeek?: number;
    appliesToAllSubjects?: boolean;
    subjectIds?: string[];
    defaultFormat?: TuitionClassFormat;
    allowOneOnOneUpgrade?: boolean;
    oneOnOneUpgradeAmount?: number;
    allowExtraLessons?: boolean;
    maxExtraLessonsPerWeek?: number;
    isActive?: boolean;
  }): void {
    if (params.name !== undefined) {
      if (!params.name.trim()) {
        throw new BusinessRuleViolationError('Plan name is required.');
      }
      this._name = params.name.trim();
    }
    if (params.description !== undefined) {
      this._description = params.description;
    }
    if (params.priceAmount !== undefined) {
      if (params.priceAmount <= 0) {
        throw new BusinessRuleViolationError('Plan price must be greater than zero.');
      }
      this._priceAmount = params.priceAmount;
    }
    if (params.currency !== undefined) {
      this._currency = params.currency.toUpperCase();
    }
    if (params.billingInterval !== undefined) {
      this._billingInterval = params.billingInterval;
    }
    if (params.lessonsPerWeek !== undefined) {
      if (params.lessonsPerWeek < 1) {
        throw new BusinessRuleViolationError('Lessons per week must be at least 1.');
      }
      this._lessonsPerWeek = params.lessonsPerWeek;
    }
    this._lessonsPerInterval =
      this._lessonsPerWeek * getWeeksPerInterval(this._billingInterval);

    if (params.appliesToAllSubjects !== undefined) {
      this._appliesToAllSubjects = params.appliesToAllSubjects;
    }
    if (this._appliesToAllSubjects) {
      this._subjectIds = [];
      this._subjectId = null;
    } else if (params.subjectIds !== undefined) {
      const unique = Array.from(new Set(params.subjectIds.filter(Boolean)));
      if (unique.length === 0) {
        throw new BusinessRuleViolationError(
          'Subject-specific plans must specify at least one subject.',
        );
      }
      this._subjectIds = unique;
      this._subjectId = unique[0];
    }

    if (params.defaultFormat !== undefined) {
      this._defaultFormat = params.defaultFormat;
    }
    if (params.allowOneOnOneUpgrade !== undefined) {
      this._allowOneOnOneUpgrade = params.allowOneOnOneUpgrade;
    }
    if (params.oneOnOneUpgradeAmount !== undefined) {
      this._oneOnOneUpgradeAmount = Math.max(0, params.oneOnOneUpgradeAmount);
    }
    if (params.allowExtraLessons !== undefined) {
      this._allowExtraLessons = params.allowExtraLessons;
    }
    if (params.maxExtraLessonsPerWeek !== undefined) {
      this._maxExtraLessonsPerWeek = Math.max(0, params.maxExtraLessonsPerWeek);
    }
    if (params.isActive !== undefined) {
      this._isActive = params.isActive;
    }

    this._touch();
  }

  public deactivate(): void {
    this._isActive = false;
    this._touch();
  }

  public activate(): void {
    this._isActive = true;
    this._touch();
  }

  public setStripePriceId(priceId: string, productId?: string | null): void {
    this._stripePriceId = priceId;
    if (productId !== undefined) {
      this._stripeProductId = productId;
    }
    this._touch();
  }

  public updatePricing(
    priceAmount: number,
    stripePriceId?: string | null,
    _correlationId?: string,
    stripeProductId?: string | null,
  ): void {
    if (priceAmount <= 0) {
      throw new BusinessRuleViolationError('Plan price must be greater than zero.');
    }
    this._priceAmount = priceAmount;
    if (stripePriceId !== undefined) {
      this._stripePriceId = stripePriceId;
    }
    if (stripeProductId !== undefined) {
      this._stripeProductId = stripeProductId;
    }
    this._touch();
  }

  public setPayPalPlanId(planId: string): void {
    this._paypalPlanId = planId;
    this._touch();
  }

  public addDiscount(discount: PlanDiscount): void {
    const existing = this._discounts.find((d) => d.id.value === discount.id.value);
    if (existing) {
      throw new BusinessRuleViolationError(`Discount '${discount.id.value}' already exists on plan.`);
    }
    this._discounts.push(discount);
    this._touch();
  }

  public removeDiscount(discountId: PlanDiscountId): void {
    const discount = this._discounts.find((d) => d.id.value === discountId.value);
    if (discount) {
      discount.deactivate();
      this._touch();
    }
  }

  public findDiscount(discountId: PlanDiscountId): PlanDiscount | null {
    return this._discounts.find((d) => d.id.value === discountId.value) ?? null;
  }

  public applyDiscount(
    parentId: string,
    discountCode?: string,
    baseAmountOverride?: number,
  ): { discount: PlanDiscount | null; effectivePrice: number } {
    let matchedDiscount: PlanDiscount | null = null;

    for (const d of this._discounts) {
      if (d.isApplicable(parentId, discountCode)) {
        matchedDiscount = d;
        break;
      }
    }

    const base = baseAmountOverride ?? this._priceAmount;
    const effectivePrice = matchedDiscount
      ? matchedDiscount.calculateEffectivePrice(base)
      : base;

    return { discount: matchedDiscount, effectivePrice };
  }

  private _touch(): void {
    this._updatedAt = new Date();
  }
}
