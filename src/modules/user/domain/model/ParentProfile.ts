import { AggregateRoot } from '@modules/shared';
import { ParentProfileCreatedEvent } from '../events/parent-profile-created-event';
import { ParentProfileId, UserId } from '../value-objects';

export class ParentProfile extends AggregateRoot<ParentProfileId> {
  public readonly userId: UserId;
  private _phoneNumber: string | null;
  private _stripeCustomerId: string | null;
  public readonly createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: ParentProfileId;
    userId: UserId;
    phoneNumber: string | null;
    stripeCustomerId: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);
    this.userId = params.userId;
    this._phoneNumber = params.phoneNumber;
    this._stripeCustomerId = params.stripeCustomerId;
    this.createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  public static create(params: {
    id: ParentProfileId;
    userId: UserId;
    phoneNumber?: string;
    stripeCustomerId?: string | null;
    correlationId?: string;
  }): ParentProfile {
    const now = new Date();

    const profile = new ParentProfile({
      id: params.id,
      userId: params.userId,
      phoneNumber: params.phoneNumber?.trim() || null,
      stripeCustomerId: params.stripeCustomerId ?? null,
      createdAt: now,
      updatedAt: now,
    });

    profile.addDomainEvent(
      new ParentProfileCreatedEvent(
        params.id.value,
        new ParentProfileCreatedEvent.Payload(params.id.value, params.userId.value),
        params.correlationId ?? params.id.value,
      ),
    );

    return profile;
  }

  public static reconstitute(params: {
    id: ParentProfileId;
    userId: UserId;
    phoneNumber: string | null;
    stripeCustomerId?: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): ParentProfile {
    return new ParentProfile({
      ...params,
      stripeCustomerId: params.stripeCustomerId ?? null,
    });
  }

  public setStripeCustomerId(customerId: string): void {
    this._stripeCustomerId = customerId;
    this.touch();
  }

  public get stripeCustomerId(): string | null {
    return this._stripeCustomerId;
  }

  public updateProfile(params: {
    phoneNumber?: string | null;
  }): void {
    if (params.phoneNumber !== undefined) {
      this._phoneNumber = params.phoneNumber?.trim() || null;
    }

    this.touch();
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  public get phoneNumber(): string | null {
    return this._phoneNumber;
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }
}
