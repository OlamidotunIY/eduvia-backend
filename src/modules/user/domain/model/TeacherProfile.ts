import { AggregateRoot } from '@modules/shared';
import { TeacherProfileId, UserId } from '../value-objects';

export interface TeacherAccomplishment {
  title: string;
  issuer?: string | null;
  year?: string | null;
}

export class TeacherProfile extends AggregateRoot<TeacherProfileId> {
  public readonly userId: UserId;

  private _headline: string | null;
  private _bio: string | null;
  private _phoneNumber: string | null;
  private _avatarUrl: string | null;
  private _qualification: string;
  private _yearOfExperience: number;
  private _activeOrganizationId: string | null;
  private _subjects: string[];
  private _accomplishments: TeacherAccomplishment[];
  public readonly createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: TeacherProfileId;
    userId: UserId;
    activeOrganizationId: string | null;
    headline: string | null;
    bio: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
    qualification: string;
    yearOfExperience: number;
    subjects: string[];
    accomplishments: TeacherAccomplishment[];
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);
    this.userId = params.userId;
    this._activeOrganizationId = params.activeOrganizationId;
    this._headline = params.headline;
    this._bio = params.bio;
    this._phoneNumber = params.phoneNumber;
    this._avatarUrl = params.avatarUrl;
    this._qualification = params.qualification;
    this._yearOfExperience = params.yearOfExperience;
    this._subjects = [...params.subjects];
    this._accomplishments = params.accomplishments.map((item) => ({ ...item }));
    this.createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  public static create(params: {
    userId: UserId;
    headline?: string | null;
    bio?: string | null;
    qualification: string;
    yearOfExperience: number;
    phoneNumber?: string | null;
    avatarUrl?: string | null;
    subjects?: string[];
    accomplishments?: TeacherAccomplishment[];
  }): TeacherProfile {
    const now = new Date();

    return new TeacherProfile({
      id: TeacherProfileId.create(),
      userId: params.userId,
      activeOrganizationId: null,
      headline: params.headline ?? null,
      bio: params.bio ?? null,
      phoneNumber: params.phoneNumber ?? null,
      avatarUrl: params.avatarUrl ?? null,
      qualification: params.qualification,
      yearOfExperience: params.yearOfExperience,
      subjects: params.subjects ?? [],
      accomplishments: params.accomplishments ?? [],
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(params: {
    id: TeacherProfileId;
    userId: UserId;
    activeOrganizationId: string | null;
    headline?: string | null;
    bio: string | null;
    phoneNumber: string | null;
    avatarUrl: string | null;
    qualification: string;
    yearOfExperience: number;
    subjects: string[];
    accomplishments?: TeacherAccomplishment[];
    createdAt: Date;
    updatedAt: Date;
  }): TeacherProfile {
    return new TeacherProfile({
      ...params,
      headline: params.headline ?? null,
      accomplishments: params.accomplishments ?? [],
    });
  }

  public get headline(): string | null {
    return this._headline;
  }

  public get bio(): string | null {
    return this._bio;
  }

  public get phoneNumber(): string | null {
    return this._phoneNumber;
  }

  public get avatarUrl(): string | null {
    return this._avatarUrl;
  }

  public get qualification(): string {
    return this._qualification;
  }

  public get yearOfExperience(): number {
    return this._yearOfExperience;
  }

  public get activeOrganizationId(): string | null {
    return this._activeOrganizationId;
  }

  public get subjects(): string[] {
    return [...this._subjects];
  }

  public get accomplishments(): TeacherAccomplishment[] {
    return this._accomplishments.map((item) => ({ ...item }));
  }

  public get updatedAt(): Date {
    return this._updatedAt;
  }

  public updatePortfolio(params: {
    headline?: string | null;
    bio?: string | null;
    qualification?: string;
    yearOfExperience?: number;
    subjects?: string[];
    accomplishments?: TeacherAccomplishment[];
  }): void {
    if (params.headline !== undefined) {
      const normalized = params.headline?.trim() ?? '';
      this._headline = normalized.length > 0 ? normalized : null;
    }
    if (params.bio !== undefined) {
      const normalized = params.bio?.trim() ?? '';
      this._bio = normalized.length > 0 ? normalized : null;
    }
    if (params.qualification !== undefined) {
      this._qualification = params.qualification.trim();
    }
    if (params.yearOfExperience !== undefined) {
      this._yearOfExperience = Math.max(0, Math.floor(params.yearOfExperience));
    }
    if (params.subjects !== undefined) {
      this._subjects = params.subjects
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }
    if (params.accomplishments !== undefined) {
      this._accomplishments = params.accomplishments
        .filter((item) => item && typeof item.title === 'string' && item.title.trim().length > 0)
        .map((item) => ({
          title: item.title.trim(),
          issuer: item.issuer?.trim() || null,
          year: item.year?.trim() || null,
        }));
    }
    this._updatedAt = new Date();
  }
}
