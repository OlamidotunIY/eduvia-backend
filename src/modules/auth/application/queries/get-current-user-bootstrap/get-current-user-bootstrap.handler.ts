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
    const organizations = await this.organizationQueryPort.getOrganizationsForUser(user.id);
    const organizationDtos = organizations.map((item) => ({
      id: item.organization.id, name: item.organization.name, slug: item.organization.slug,
      role: item.membership.role, status: item.organization.status, memberCount: item.memberCount,
    }));
    const active = user.activeOrganizationId
      ? organizationDtos.find((organization) => organization.id === user.activeOrganizationId) ?? null
      : null;
    const activeAuthorization = active
      ? await this.organizationAuthorizationQuery.getEffectiveAuthorization(active.id, user.id)
      : null;
    const billingStatus =
      active && this.billingQueryPort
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
        roleName: activeAuthorization?.roleName ?? active.role,
        permissions: activeAuthorization?.permissions ?? [],
        memberCount: active.memberCount,
      },
      organizations: organizationDtos,
      activePlan: active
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
