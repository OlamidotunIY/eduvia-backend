import { AggregateRoot } from '@modules/shared';
import { OrganizationId, OrganizationInvitationId } from '../value-objects';
import { InvitationRole } from '../value-objects/org-invitation.role.v0';
import { InvitationStatus } from '../value-objects/org-invitation-status.v0';
import { OrganizationInvitationSentEvent } from '../events/org-invitation-sent.event';
import { OrganizationInvitationAcceptedEvent } from '../events/org-invitation-accepted.event';
import { OrganizationInvariantError, OrganizationInvitationExpired } from '../errors';

export class OrganizationInvitation extends AggregateRoot<OrganizationInvitationId> {
  public readonly orgId: OrganizationId;
  public readonly inviterUserId: string;
  public readonly inviteeEmail: string;
  public readonly role: InvitationRole;
  public readonly subjects: string[];
  private _tokenHash: string;
  private _status: InvitationStatus;
  private _expiresAt: Date;
  private _acceptedAt: Date | null;
  private _declinedAt: Date | null;
  public readonly createdAt: Date;

  private constructor(params: {
    id: OrganizationInvitationId;
    orgId: OrganizationId;
    inviterUserId: string;
    inviteeEmail: string;
    role: InvitationRole;
    subjects: string[];
    tokenHash: string;
    status: InvitationStatus;
    expiresAt: Date;
    acceptedAt: Date | null;
    declinedAt?: Date | null;
    createdAt: Date;
  }) {
    super(params.id);

    this.orgId = params.orgId;
    this.inviterUserId = params.inviterUserId;
    this.inviteeEmail = params.inviteeEmail;
    this.role = params.role;
    this.subjects = params.subjects;
    this._tokenHash = params.tokenHash;
    this._status = params.status;
    this._expiresAt = params.expiresAt;
    this._acceptedAt = params.acceptedAt;
    this._declinedAt = params.declinedAt ?? null;
    this.createdAt = params.createdAt;
  }

  public static create(params: {
    orgId: OrganizationId;
    inviterUserId: string;
    inviteeEmail: string;
    role: InvitationRole;
    subjects?: string[];
    tokenHash: string;
    rawToken: string;
    orgName?: string;
    inviterName?: string;
    correlationId: string;
  }): OrganizationInvitation {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

    const invitation = new OrganizationInvitation({
      id: OrganizationInvitationId.create(),
      orgId: params.orgId,
      inviterUserId: params.inviterUserId,
      inviteeEmail: params.inviteeEmail,
      role: params.role,
      subjects: params.subjects ?? [],
      tokenHash: params.tokenHash,
      status: InvitationStatus.PENDING,
      expiresAt,
      acceptedAt: null,
      createdAt: now,
    });

    invitation.addDomainEvent(
      new OrganizationInvitationSentEvent(
        invitation.getId(),
        new OrganizationInvitationSentEvent.Payload(
          invitation.getId(),
          invitation.orgId,
          invitation.inviteeEmail,
          invitation.role,
          params.rawToken,
          params.orgName,
          params.inviterName,
          expiresAt.toISOString(),
        ),
        params.correlationId,
      ),
    );

    return invitation;
  }

  public static reconstitute(params: {
    id: OrganizationInvitationId;
    orgId: OrganizationId;
    inviterUserId: string;
    inviteeEmail: string;
    role: InvitationRole;
    subjects: string[];
    tokenHash: string;
    status: InvitationStatus;
    expiresAt: Date;
    acceptedAt: Date | null;
    declinedAt?: Date | null;
    createdAt: Date;
  }): OrganizationInvitation {
    return new OrganizationInvitation(params);
  }

  public isValid(): boolean {
    return this._status === InvitationStatus.PENDING && this._expiresAt.getTime() > Date.now();
  }

  public accept(acceptedByUserId: string, correlationId: string): void {
    if (this._status !== InvitationStatus.PENDING) {
      throw new OrganizationInvariantError('Invitation Not Pending');
    }
    if (this._expiresAt.getTime() <= Date.now()) {
      throw new OrganizationInvitationExpired();
    }

    this._status = InvitationStatus.ACCEPTED;
    this._acceptedAt = new Date();

    this.addDomainEvent(
      new OrganizationInvitationAcceptedEvent(
        this.getId(),
        new OrganizationInvitationAcceptedEvent.Payload(
          this.getId(),
          this.orgId,
          acceptedByUserId,
          this.role,
          this.subjects,
        ),
        correlationId,
      ),
    );
  }

  public decline(): void {
    if (this._status === InvitationStatus.DECLINED) {
      return;
    }
    if (this._status !== InvitationStatus.PENDING) {
      throw new OrganizationInvariantError('Invitation is no longer pending');
    }
    if (this._expiresAt.getTime() <= Date.now()) {
      throw new OrganizationInvitationExpired();
    }

    this._status = InvitationStatus.DECLINED;
    this._declinedAt = new Date();
  }

  public resend(params: {
    tokenHash: string;
    rawToken: string;
    expiresAt?: Date;
    orgName?: string;
    inviterName?: string;
    correlationId: string;
  }): void {
    if (this._status === InvitationStatus.ACCEPTED) {
      throw new OrganizationInvariantError('Cannot resend an accepted invitation');
    }

    const expiresAt = params.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    this._tokenHash = params.tokenHash;
    this._expiresAt = expiresAt;
    this._status = InvitationStatus.PENDING;
    this._declinedAt = null;

    this.addDomainEvent(
      new OrganizationInvitationSentEvent(
        this.getId(),
        new OrganizationInvitationSentEvent.Payload(
          this.getId(),
          this.orgId,
          this.inviteeEmail,
          this.role,
          params.rawToken,
          params.orgName,
          params.inviterName,
          expiresAt.toISOString(),
        ),
        params.correlationId,
      ),
    );
  }

  public revoke(): void {
    if (this._status === InvitationStatus.ACCEPTED) {
      throw new OrganizationInvariantError('Cannot revoke an accepted invitation');
    }
    if (this._status === InvitationStatus.REVOKED) {
      return;
    }

    this._status = InvitationStatus.REVOKED;
  }

  public expire(): void {
    if (this._status !== InvitationStatus.PENDING) {
      return;
    }
    if (this._expiresAt.getTime() > Date.now()) {
      return;
    }

    this._status = InvitationStatus.EXPIRED;
  }

  public matchesTokenHash(tokenHash: string): boolean {
    return this._tokenHash === tokenHash;
  }

  public get status(): InvitationStatus {
    return this._status;
  }

  public get tokenHash(): string {
    return this._tokenHash;
  }

  public get expiresAt(): Date {
    return this._expiresAt;
  }

  public get acceptedAt(): Date | null {
    return this._acceptedAt;
  }

  public get declinedAt(): Date | null {
    return this._declinedAt;
  }
}
