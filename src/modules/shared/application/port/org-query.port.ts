export interface OrganizationSummaryDTO {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  status: string;
  country: string;
  supportedCountries?: string[];
  supportedJurisdictions?: string[];
  marketplaceListed: boolean;
}

export interface SharedOrganizationSubjectDTO {
  id: string;
  orgId: string;
  name: string;
  platformSubjectId: string | null;
  description: string | null;
  isActive: boolean;
}

export interface OrganizationMembershipDTO {
  id: string;
  orgId: string;
  userId: string;
  role: string;
  status: string;
  subjects: string[];
}

export interface UserOrganizationDTO {
  organization: OrganizationSummaryDTO;
  membership: OrganizationMembershipDTO;
  memberCount: number;
}

export abstract class IOrganizationQueryPort {
  abstract getOrganizationById(
    id: string,
  ): Promise<OrganizationSummaryDTO | null>;
  abstract getOrganizationBySlug(
    slug: string,
  ): Promise<OrganizationSummaryDTO | null>;
  abstract getMembership(
    orgId: string,
    userId: string,
  ): Promise<OrganizationMembershipDTO | null>;
  abstract getOrganizationsForUser(
    userId: string,
  ): Promise<UserOrganizationDTO[]>;
  abstract listParentOrganizations(
    parentUserId: string,
  ): Promise<UserOrganizationDTO[]>;
  abstract ensureParentOrganizationLink(
    parentUserId: string,
    orgId: string,
    source?: string,
  ): Promise<void>;
  abstract getActiveAdminUserIds(orgId: string): Promise<string[]>;
  abstract getActiveMemberUserIds(orgId: string): Promise<string[]>;
  abstract isMember(orgId: string, userId: string): Promise<boolean>;
  abstract isOrgActive(id: string): Promise<boolean>;
  abstract getOrganizationSubjects(
    orgId: string,
    activeOnly?: boolean,
  ): Promise<SharedOrganizationSubjectDTO[]>;
}
