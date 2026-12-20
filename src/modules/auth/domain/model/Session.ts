import { AggregateRoot } from '../../../shared';
import { AuthInvariantError } from '../errors';
import { SessionId } from '../value-objects';

export class Session extends AggregateRoot<SessionId> {
  private _expiresAt: Date;
  private _token: string;
  public readonly createdAt: Date;
  private _updatedAt: Date;
  private _ipAddress: string | null;
  private _userAgent: string | null;
  private _deviceId: string | null;
  private _deviceName: string | null;
  private _userId: string;

  private constructor(params: {
    id: SessionId;
    expiresAt: Date;
    token: string;
    createdAt: Date;
    updatedAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
    deviceId: string | null;
    deviceName: string | null;
    userId: string;
  }) {
    super(params.id);
    this._expiresAt = params.expiresAt;
    this._token = params.token;
    this.createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
    this._ipAddress = params.ipAddress;
    this._userAgent = params.userAgent;
    this._deviceId = params.deviceId;
    this._deviceName = params.deviceName;
    this._userId = params.userId;
  }

  public static create(params: {
    id: SessionId;
    expiresAt: Date;
    token: string;
    userId: string;
    ipAddress?: string;
    userAgent?: string;
    deviceId?: string;
    deviceName?: string;
  }): Session {
    if (!params.token.trim()) {
      throw new AuthInvariantError('Session token cannot be empty');
    }
    const now = new Date();
    return new Session({
      id: params.id,
      expiresAt: params.expiresAt,
      token: params.token,
      userId: params.userId,
      ipAddress: params.ipAddress || null,
      userAgent: params.userAgent || null,
      deviceId: params.deviceId?.trim() || null,
      deviceName: params.deviceName?.trim() || null,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static reconstitute(params: {
    id: SessionId;
    expiresAt: Date;
    token: string;
    createdAt: Date;
    updatedAt: Date;
    ipAddress: string | null;
    userAgent: string | null;
    deviceId?: string | null;
    deviceName?: string | null;
    userId: string;
  }): Session {
    return new Session({
      ...params,
      deviceId: params.deviceId ?? null,
      deviceName: params.deviceName ?? null,
    });
  }

  public extend(newExpiresAt: Date): void {
    if (newExpiresAt <= this._expiresAt) {
      throw new AuthInvariantError('New expiration date must be in the future');
    }
    this._expiresAt = newExpiresAt;
    this.touch();
  }

  public rotate(params: {
    tokenHash: string;
    expiresAt: Date;
    ipAddress?: string;
    userAgent?: string;
    deviceId?: string;
    deviceName?: string;
  }): void {
    if (!params.tokenHash.trim()) {
      throw new AuthInvariantError('Session token cannot be empty');
    }
    if (params.expiresAt <= new Date()) {
      throw new AuthInvariantError('Session expiration must be in the future');
    }

    this._token = params.tokenHash;
    this._expiresAt = params.expiresAt;
    this._ipAddress = params.ipAddress ?? this._ipAddress;
    this._userAgent = params.userAgent ?? this._userAgent;
    if (params.deviceId?.trim()) {
      this._deviceId = params.deviceId.trim();
    }
    if (params.deviceName?.trim()) {
      this._deviceName = params.deviceName.trim();
    }
    this.touch();
  }

  public updateDeviceMetadata(params: {
    ipAddress?: string;
    userAgent?: string;
    deviceId?: string;
    deviceName?: string;
  }): boolean {
    let changed = false;
    if (params.ipAddress && params.ipAddress !== this._ipAddress) {
      this._ipAddress = params.ipAddress;
      changed = true;
    }
    if (params.userAgent && params.userAgent !== this._userAgent) {
      this._userAgent = params.userAgent;
      changed = true;
    }
    if (params.deviceId?.trim() && params.deviceId.trim() !== this._deviceId) {
      this._deviceId = params.deviceId.trim();
      changed = true;
    }
    if (params.deviceName?.trim() && params.deviceName.trim() !== this._deviceName) {
      this._deviceName = params.deviceName.trim();
      changed = true;
    }
    if (changed) {
      this.touch();
    }
    return changed;
  }

  public isExpired(): boolean {
    return new Date() > this._expiresAt;
  }

  private touch(): void {
    this._updatedAt = new Date();
  }

  // Getters
  public get expiresAt(): Date {
    return this._expiresAt;
  }
  public get token(): string {
    return this._token;
  }
  public get updatedAt(): Date {
    return this._updatedAt;
  }
  public get ipAddress(): string | null {
    return this._ipAddress;
  }
  public get userAgent(): string | null {
    return this._userAgent;
  }
  public get deviceId(): string | null {
    return this._deviceId;
  }
  public get deviceName(): string | null {
    return this._deviceName;
  }
  public get userId(): string {
    return this._userId;
  }
}
