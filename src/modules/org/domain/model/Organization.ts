import { AggregateRoot } from '@modules/shared';
import {
  OrganizationId,
  OrganizationStatus,
  OrganizationSubjectId,
} from '../value-objects';
import { OrganizationCreatedEvent } from '../events/org-created-event';
import { OrganizationApprovedEvent } from '../events/org-approved-event';
import {
  OrganizationAlreadySuspendedError,
  OrganizationNotActiveError,
} from '../errors';
import { OrganizationSuspendedEvent } from '../events/org-suspended-event';
import { OrganizationUpdatedEvent } from '../events/org-updated-event';
import { OrganizationListedOnMarketplaceEvent } from '../events/org-listed-marketplace.event';
import { OrganizationPolicy } from '../entities/org.policy.entity';

export interface OrganizationFaqItem {
  question: string;
  answer: string;
}

export class Organization extends AggregateRoot<OrganizationId> {
  public readonly ownerId: string;
  private _name: string;
  private _slug: string;
  private _description: string | null;
  private _logoUrl: string | null;
  private _coverImageUrl: string | null;
  private _marketplaceFaqs: OrganizationFaqItem[];
  private _websiteUrl: string | null;
  private _contactEmail: string;
  private _publicContactEmail: string | null;
  private _contactPhone: string | null;
  private _country: string;
  private _supportedCountries: string[];
  private _supportedJurisdictions: string[];
  private _timezone: string;
  private _status: OrganizationStatus;
  private _marketplaceListed: boolean;
  private _acceptingTeachers: boolean;
  private _acceptingTeachersFor: OrganizationSubjectId[];
  private _policy: OrganizationPolicy | null;
  private _defaultLessonDurationMins: number;
  private _lessonBufferMins: number;
  private _aiLessonNoteDrafting: boolean;
  private _autoRecordLiveLessons: boolean;
  private _instantStudentBooking: boolean;
  public readonly createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: OrganizationId;
    ownerId: string;
    name: string;
    slug: string;
    description: string | null;
    logoUrl: string | null;
    coverImageUrl: string | null;
    marketplaceFaqs: OrganizationFaqItem[];
    websiteUrl: string | null;
    contactEmail: string;
    publicContactEmail: string | null;
    contactPhone: string | null;
    country: string;
    supportedCountries: string[];
    supportedJurisdictions: string[];
    timezone: string;
    status: OrganizationStatus;
    marketplaceListed: boolean;
    acceptingTeachers: boolean;
    acceptingTeachersFor: OrganizationSubjectId[];
    policy: OrganizationPolicy | null;
    defaultLessonDurationMins: number;
    lessonBufferMins: number;
    aiLessonNoteDrafting: boolean;
    autoRecordLiveLessons: boolean;
    instantStudentBooking: boolean;
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);

    this.ownerId = params.ownerId;
    this._name = params.name;
    this._slug = params.slug;
    this._description = params.description;
    this._logoUrl = params.logoUrl;
    this._coverImageUrl = params.coverImageUrl;
    this._marketplaceFaqs = params.marketplaceFaqs;
    this._websiteUrl = params.websiteUrl;
    this._contactEmail = params.contactEmail;
    this._publicContactEmail = params.publicContactEmail;
    this._contactPhone = params.contactPhone;
    this._country = params.country;
    this._supportedCountries = params.supportedCountries;
    this._supportedJurisdictions = params.supportedJurisdictions;
    this._timezone = params.timezone;
    this._status = params.status;
    this._marketplaceListed = params.marketplaceListed;
    this._acceptingTeachers = params.acceptingTeachers;
    this._acceptingTeachersFor = params.acceptingTeachersFor;
    this._policy = params.policy;
    this._defaultLessonDurationMins = params.defaultLessonDurationMins;
    this._lessonBufferMins = params.lessonBufferMins;
    this._aiLessonNoteDrafting = params.aiLessonNoteDrafting;
    this._autoRecordLiveLessons = params.autoRecordLiveLessons;
    this._instantStudentBooking = params.instantStudentBooking;
    this.createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  public static create(params: {
    ownerId: string;
    name: string;
    slug: string;
    contactEmail: string;
    country: string;
    timezone: string;
    correlationId: string;
    description?: string | null;
    logoUrl?: string | null;
    coverImageUrl?: string | null;
    marketplaceFaqs?: OrganizationFaqItem[];
    websiteUrl?: string | null;
    marketplaceListed?: boolean;
    acceptingTeachers?: boolean;
  }): Organization {
    const now = new Date();

    const organization = new Organization({
      id: OrganizationId.create(),
      ownerId: params.ownerId,
      name: params.name,
      slug: params.slug,
      description: params.description ?? null,
      logoUrl: params.logoUrl ?? null,
      coverImageUrl: params.coverImageUrl ?? null,
      marketplaceFaqs: params.marketplaceFaqs ?? [],
      websiteUrl: params.websiteUrl ?? null,
      contactEmail: params.contactEmail,
      publicContactEmail: null,
      contactPhone: null,
      country: params.country,
      supportedCountries: [],
      supportedJurisdictions: [],
      timezone: params.timezone,
      status: OrganizationStatus.ACTIVE,
      marketplaceListed: params.marketplaceListed ?? false,
      acceptingTeachers: params.acceptingTeachers ?? false,
      acceptingTeachersFor: [],
      policy: null,
      defaultLessonDurationMins: 60,
      lessonBufferMins: 10,
      aiLessonNoteDrafting: true,
      autoRecordLiveLessons: false,
      instantStudentBooking: false,
      createdAt: now,
      updatedAt: now,
    });

    organization.addDomainEvent(
      new OrganizationCreatedEvent(
        organization.getId(),
        new OrganizationCreatedEvent.Payload(
          organization.getId(),
          organization.ownerId,
          params.name,
          params.slug,
          params.contactEmail,
        ),
        params.correlationId,
      ),
    );
    return organization;
  }

  public static reconstitute(params: {
    id: OrganizationId;
    ownerId: string;
    name: string;
    slug: string;
    description: string | null;
    logoUrl: string | null;
    coverImageUrl?: string | null;
    marketplaceFaqs?: OrganizationFaqItem[];
    websiteUrl: string | null;
    contactEmail: string;
    publicContactEmail?: string | null;
    contactPhone: string | null;
    country: string;
    supportedCountries?: string[];
    supportedJurisdictions?: string[];
    timezone: string;
    status: OrganizationStatus;
    marketplaceListed: boolean;
    acceptingTeachers: boolean;
    acceptingTeachersFor: OrganizationSubjectId[];
    policy: OrganizationPolicy;
    defaultLessonDurationMins?: number;
    lessonBufferMins?: number;
    aiLessonNoteDrafting?: boolean;
    autoRecordLiveLessons?: boolean;
    instantStudentBooking?: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): Organization {
    return new Organization({
      ...params,
      coverImageUrl: params.coverImageUrl ?? null,
      marketplaceFaqs: params.marketplaceFaqs ?? [],
      publicContactEmail: params.publicContactEmail ?? null,
      supportedCountries: params.supportedCountries ?? [],
      supportedJurisdictions: params.supportedJurisdictions ?? [],
      defaultLessonDurationMins: params.defaultLessonDurationMins ?? 60,
      lessonBufferMins: params.lessonBufferMins ?? 10,
      aiLessonNoteDrafting: params.aiLessonNoteDrafting ?? true,
      autoRecordLiveLessons: params.autoRecordLiveLessons ?? false,
      instantStudentBooking: params.instantStudentBooking ?? false,
    });
  }

  public addPolicy(): void {
    this._policy = OrganizationPolicy.create(this.id.toString());
  }

  public updatePolicy(params: {
    minimumBookingNoticeHours?: number;
    cancellationWindowHours?: number;
    noShowWaitMinutes?: number;
    autoRescheduleOnNoShow?: boolean;
    lessonPlanRequired?: boolean;
    reportRequiredWithinHours?: number;
  }): void {
    if (!this._policy) {
      this.addPolicy();
    }
    this._policy = this._policy.update(params);
    this._updatedAt = new Date();
  }

  public updateSchedulingSettings(params: {
    defaultLessonDurationMins?: number;
    lessonBufferMins?: number;
    aiLessonNoteDrafting?: boolean;
    autoRecordLiveLessons?: boolean;
    instantStudentBooking?: boolean;
  }): void {
    if (params.defaultLessonDurationMins !== undefined) {
      this._defaultLessonDurationMins = params.defaultLessonDurationMins;
    }
    if (params.lessonBufferMins !== undefined) {
      this._lessonBufferMins = params.lessonBufferMins;
    }
    if (params.aiLessonNoteDrafting !== undefined) {
      this._aiLessonNoteDrafting = params.aiLessonNoteDrafting;
    }
    if (params.autoRecordLiveLessons !== undefined) {
      this._autoRecordLiveLessons = params.autoRecordLiveLessons;
    }
    if (params.instantStudentBooking !== undefined) {
      this._instantStudentBooking = params.instantStudentBooking;
    }
    this._updatedAt = new Date();
  }

  public updateProfile(params: {
    name?: string;
    description?: string | null;
    logoUrl?: string | null;
    coverImageUrl?: string | null;
    marketplaceFaqs?: OrganizationFaqItem[];
    websiteUrl?: string | null;
    contactEmail?: string;
    publicContactEmail?: string | null;
    contactPhone?: string | null;
    country?: string;
    supportedCountries?: string[];
    supportedJurisdictions?: string[];
    timezone?: string;
    correlationId: string;
  }): void {
    const changedFields: Record<string, unknown> = {};

    if (params.name !== undefined) {
      this._name = params.name;
      changedFields.name = params.name;
    }

    if (params.description !== undefined) {
      this._description = params.description;
      changedFields.description = params.description;
    }

    if (params.logoUrl !== undefined) {
      this._logoUrl = params.logoUrl;
      changedFields.logoUrl = params.logoUrl;
    }

    if (params.coverImageUrl !== undefined) {
      this._coverImageUrl = params.coverImageUrl;
      changedFields.coverImageUrl = params.coverImageUrl;
    }

    if (params.marketplaceFaqs !== undefined) {
      this._marketplaceFaqs = params.marketplaceFaqs;
      changedFields.marketplaceFaqs = params.marketplaceFaqs;
    }

    if (params.websiteUrl !== undefined) {
      this._websiteUrl = params.websiteUrl;
      changedFields.websiteUrl = params.websiteUrl;
    }

    if (params.contactEmail !== undefined) {
      this._contactEmail = params.contactEmail;
      changedFields.contactEmail = params.contactEmail;
    }

    if (params.publicContactEmail !== undefined) {
      this._publicContactEmail = params.publicContactEmail;
      changedFields.publicContactEmail = params.publicContactEmail;
    }

    if (params.contactPhone !== undefined) {
      this._contactPhone = params.contactPhone;
      changedFields.contactPhone = params.contactPhone;
    }

    if (params.country !== undefined) {
      this._country = params.country;
      changedFields.country = params.country;
    }

    if (params.supportedCountries !== undefined) {
      const normalized = Array.from(
        new Set(
          params.supportedCountries
            .map((c) => c.trim().toUpperCase())
            .filter(Boolean),
        ),
      );
      this._supportedCountries = normalized;
      changedFields.supportedCountries = normalized;
    }

    if (params.supportedJurisdictions !== undefined) {
      const normalized = Array.from(
        new Set(
          params.supportedJurisdictions
            .map((j) => j.trim().toUpperCase())
            .filter(Boolean),
        ),
      );
      this._supportedJurisdictions = normalized;
      changedFields.supportedJurisdictions = normalized;
    }

    if (params.timezone !== undefined) {
      this._timezone = params.timezone;
      changedFields.timezone = params.timezone;
    }

    this._updatedAt = new Date();

    this.addDomainEvent(
      new OrganizationUpdatedEvent(
        this.getId(),
        new OrganizationUpdatedEvent.Payload(this.getId(), changedFields),
        params.correlationId,
      ),
    );
  }

  public approve(correlationId: string): void {
    this._status = OrganizationStatus.ACTIVE;
    this._updatedAt = new Date();

    this.addDomainEvent(
      new OrganizationApprovedEvent(
        this.getId(),
        new OrganizationApprovedEvent.Payload(this.getId(), this.ownerId),
        correlationId,
      ),
    );
  }

  public suspend(correlationId: string): void {
    if (this._status === OrganizationStatus.SUSPENDED) {
      throw new OrganizationAlreadySuspendedError();
    }

    this._status = OrganizationStatus.SUSPENDED;

    this._marketplaceListed = false;
    this._acceptingTeachersFor = [];
    this._updatedAt = new Date();

    this.addDomainEvent(
      new OrganizationSuspendedEvent(
        this.getId(),
        new OrganizationSuspendedEvent.Payload(this.getId(), this.ownerId),
        correlationId,
      ),
    );
  }

  public listOnMarketPlace(correlationId: string): void {
    if (this._status !== OrganizationStatus.ACTIVE) {
      throw new OrganizationNotActiveError(
        'Only active organizations can be listed on marketplace',
      );
    }

    this._marketplaceListed = true;
    this._updatedAt = new Date();

    this.addDomainEvent(
      new OrganizationListedOnMarketplaceEvent(
        this.getId(),
        new OrganizationListedOnMarketplaceEvent.Payload(this.getId()),
        correlationId,
      ),
    );
  }

  public delistFromMarket(): void {
    this._marketplaceListed = false;
    this._updatedAt = new Date();
  }

  public openForTeacherApplication(): void {
    if (this._status !== OrganizationStatus.ACTIVE) {
      throw new OrganizationNotActiveError(
        'Only active organizations can accept teacher applications',
      );
    }
    this._acceptingTeachers = true;
    this._updatedAt = new Date();
  }

  public closeTeacherApplications(): void {
    this._acceptingTeachers = false;
    this._updatedAt = new Date();
  }

  public setAcceptingTeachersFor(subjectIds: OrganizationSubjectId[]): void {
    this._acceptingTeachersFor = subjectIds;
    this._updatedAt = new Date();
  }

  public get name(): string {
    return this._name;
  }

  public get slug(): string {
    return this._slug;
  }

  public get description(): string | null {
    return this._description;
  }

  public get logoUrl(): string | null {
    return this._logoUrl;
  }

  public get coverImageUrl(): string | null {
    return this._coverImageUrl;
  }

  public get marketplaceFaqs(): OrganizationFaqItem[] {
    return [...this._marketplaceFaqs];
  }

  public get websiteUrl(): string | null {
    return this._websiteUrl;
  }

  public get contactEmail(): string {
    return this._contactEmail;
  }

  public get publicContactEmail(): string | null {
    return this._publicContactEmail;
  }

  public get contactPhone(): string | null {
    return this._contactPhone;
  }

  public get country(): string {
    return this._country;
  }

  public get supportedCountries(): string[] {
    return [...this._supportedCountries];
  }

  public get supportedJurisdictions(): string[] {
    return [...this._supportedJurisdictions];
  }

  public get timezone(): string {
    return this._timezone;
  }

  public get status(): OrganizationStatus {
    return this._status;
  }

  public get marketplaceListed(): boolean {
    return this._marketplaceListed;
  }

  public get acceptingTeachers(): boolean {
    return this._acceptingTeachers;
  }

  public get acceptingTeachersFor(): OrganizationSubjectId[] {
    return [...this._acceptingTeachersFor];
  }

  public get policy(): OrganizationPolicy {
    return this._policy as OrganizationPolicy;
  }

  public get defaultLessonDurationMins(): number {
    return this._defaultLessonDurationMins;
  }

  public get lessonBufferMins(): number {
    return this._lessonBufferMins;
  }

  public get aiLessonNoteDrafting(): boolean {
    return this._aiLessonNoteDrafting;
  }

  public get autoRecordLiveLessons(): boolean {
    return this._autoRecordLiveLessons;
  }

  public get instantStudentBooking(): boolean {
    return this._instantStudentBooking;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public isActive(): boolean {
    return this._status === OrganizationStatus.ACTIVE;
  }

  public isSuspended(): boolean {
    return this._status === OrganizationStatus.SUSPENDED;
  }
}
