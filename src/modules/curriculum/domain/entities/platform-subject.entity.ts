import { PlatformSubjectId } from '../value-objects';

export interface PlatformSubjectProps {
  id: PlatformSubjectId;
  name: string;
  shortCode: string;
  slug?: string | null;
  category?: string;
  description?: string | null;
  displayOrder?: number;
  featured?: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt?: Date;
}

export class PlatformSubject {
  public readonly id: PlatformSubjectId;
  private _name: string;
  private _shortCode: string;
  private _slug: string | null;
  private _category: string;
  private _description: string | null;
  private _displayOrder: number;
  private _featured: boolean;
  private _isActive: boolean;
  private _createdAt: Date;
  private _updatedAt: Date;

  private constructor(props: PlatformSubjectProps) {
    if (!props.name || props.name.trim().length === 0) {
      throw new Error('PlatformSubject name cannot be empty.');
    }
    if (!props.shortCode || props.shortCode.trim().length === 0) {
      throw new Error('PlatformSubject shortCode cannot be empty.');
    }
    this.id = props.id;
    this._name = props.name.trim();
    this._shortCode = props.shortCode.trim().toUpperCase();
    this._slug =
      props.slug ??
      props.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    this._category = props.category?.trim() || 'General';
    this._description = props.description ?? null;
    this._displayOrder = props.displayOrder ?? 0;
    this._featured = props.featured ?? false;
    this._isActive = props.isActive;
    this._createdAt = new Date(props.createdAt);
    this._updatedAt = props.updatedAt ? new Date(props.updatedAt) : new Date(props.createdAt);
  }

  public static create(props: {
    id?: PlatformSubjectId;
    name: string;
    shortCode: string;
    slug?: string | null;
    category?: string;
    description?: string | null;
    displayOrder?: number;
    featured?: boolean;
    isActive?: boolean;
  }): PlatformSubject {
    const now = new Date();
    return new PlatformSubject({
      id: props.id ?? PlatformSubjectId.create(),
      name: props.name,
      shortCode: props.shortCode,
      slug: props.slug,
      category: props.category,
      description: props.description ?? null,
      displayOrder: props.displayOrder ?? 0,
      featured: props.featured ?? false,
      isActive: props.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(props: PlatformSubjectProps): PlatformSubject {
    return new PlatformSubject(props);
  }

  public get name(): string {
    return this._name;
  }

  public get shortCode(): string {
    return this._shortCode;
  }

  public get slug(): string | null {
    return this._slug;
  }

  public get category(): string {
    return this._category;
  }

  public get description(): string | null {
    return this._description;
  }

  public get displayOrder(): number {
    return this._displayOrder;
  }

  public get featured(): boolean {
    return this._featured;
  }

  public get isActive(): boolean {
    return this._isActive;
  }

  public get createdAt(): Date {
    return new Date(this._createdAt);
  }

  public get updatedAt(): Date {
    return new Date(this._updatedAt);
  }

  public update(name?: string, description?: string | null): void {
    if (name !== undefined) {
      if (!name || name.trim().length === 0) {
        throw new Error('PlatformSubject name cannot be empty.');
      }
      this._name = name.trim();
    }
    if (description !== undefined) {
      this._description = description ?? null;
    }
    this._updatedAt = new Date();
  }

  public activate(): void {
    this._isActive = true;
    this._updatedAt = new Date();
  }

  public deactivate(): void {
    this._isActive = false;
    this._updatedAt = new Date();
  }
}
