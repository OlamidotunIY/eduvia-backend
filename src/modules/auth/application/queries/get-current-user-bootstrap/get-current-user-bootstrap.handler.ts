import { Inject, Optional } from '@nestjs/common';
import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { GetCurrentUserBootstrapQuery } from './get-current-user-bootstrap.query';
import { CurrentUserBootstrapDTO } from './get-current-user-bootstrap.payload';
import {
  IBillingQueryPort,
  IOrganizationAuthorizationQueryPort,
  IOrganizationQueryPort,
  IUserQueryPort,
} from '@modules/shared';

@QueryHandler(GetCurrentUserBootstrapQuery)
export class GetCurrentUserBootstrapHandler implements IQueryHandler<GetCurrentUserBootstrapQuery, CurrentUserBootstrapDTO> {
  constructor(
    private readonly userQueryPort: IUserQueryPort,
    private readonly organizationQueryPort: IOrganizationQueryPort,
    private readonly organizationAuthorizationQuery: IOrganizationAuthorizationQueryPort,
    @Optional()
    @Inject(IBillingQueryPort)
    private readonly billingQueryPort?: IBillingQueryPort,
  ) {}

  async execute(query: GetCurrentUserBootstrapQuery): Promise<CurrentUserBootstrapDTO> {
    const { payload } = query;

    const user = await this.userQueryPort.getUserById(payload.userId);
    if (!user) throw new Error('User not found');
    const staffOrganizations = await this.organizationQueryPort.getOrganizationsForUser(user.id);
    const parentOrganizations =
      user.userType === 'parent'
        ? await this.organizationQueryPort.listParentOrganizations(user.id)
        : [];
    const mergedById = new Map<string, (typeof staffOrganizations)[number]>();
    for (const item of staffOrganizations) {
      mergedById.set(item.organization.id, item);
    }
    for (const item of parentOrganizations) {
      if (!mergedById.has(item.organization.id)) {
        mergedById.set(item.organization.id, item);
      }
    }
    const organizations = Array.from(mergedById.values());
    const organizationDtos = organizations.map((item) => ({
      id: item.organization.id, name: item.organization.name, slug: item.organization.slug,
      role: item.membership.role, status: item.organization.status, memberCount: item.memberCount,
    }));
    const active = user.activeOrganizationId
      ? organizationDtos.find((organization) => organization.id === user.activeOrganizationId) ?? null
      : null;
    const isParentContext = active?.role === 'parent';
    const activeAuthorization =
      active && !isParentContext
        ? await this.organizationAuthorizationQuery.getEffectiveAuthorization(active.id, user.id)
        : null;
    const billingStatus =
      active && !isParentContext && this.billingQueryPort
        ? await this.billingQueryPort.getOrgBillingStatus(active.id).catch(() => null)
        : null;
    const planTier = billingStatus?.planTier ?? 'free';
    const canUseOrchestration =
      planTier !== 'free' || (billingStatus?.purchasedAiTokensBalance ?? 0) > 0;

    return {
      user: {
        id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName,
        image: user.image, userType: user.userType, onboardingStatus: user.onboardingStatus,
        emailVerified: user.emailVerified, timezone: user.timezone,
      },
      activeOrganization: active && {
        id: active.id,
        name: active.name,
        slug: active.slug,
        role: active.role,
        roleId: activeAuthorization?.roleId ?? null,
        roleName: isParentContext
          ? 'Parent'
          : (activeAuthorization?.roleName ?? active.role),
        permissions: activeAuthorization?.permissions ?? [],
        memberCount: active.memberCount,
      },
      organizations: organizationDtos,
      activePlan:
        active && !isParentContext
          ? {
            planTier,
            name: planTier.charAt(0).toUpperCase() + planTier.slice(1),
            status: billingStatus?.status ?? 'active',
            maxAiModelTier: canUseOrchestration
              ? (billingStatus?.maxAiModelTier ?? 'low')
              : 'low',
            canUseOrchestration,
          }
        : null,
    };
  }
}
