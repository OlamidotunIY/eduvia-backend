import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { OrganizationAuthorizationDTO } from '../../application/port';

const ORG_WIDE_ACADEMIC_MANAGEMENT_PERMISSIONS = [
  'organization:update',
  'members:manage',
  'roles:manage',
  'curriculum:manage',
];

const ORG_WIDE_ACADEMIC_ROLE_NAMES = new Set([
  'Owner',
  'Admin',
  'Academic Coordinator',
  'Lead Teacher',
]);

export function hasOrgWideAcademicManagement(
  authorization?: OrganizationAuthorizationDTO | null,
): boolean {
  if (!authorization?.isActive) {
    return false;
  }

  if (
    authorization.permissions?.some((permission) =>
      ORG_WIDE_ACADEMIC_MANAGEMENT_PERMISSIONS.includes(permission),
    )
  ) {
    return true;
  }

  return ORG_WIDE_ACADEMIC_ROLE_NAMES.has(authorization.roleName);
}

export const CurrentOrganizationAuthorization = createParamDecorator(
  (
    _data: undefined,
    ctx: ExecutionContext,
  ): OrganizationAuthorizationDTO | undefined => {
    const request = ctx.switchToHttp().getRequest();
    return request.organizationAuthorization as
      | OrganizationAuthorizationDTO
      | undefined;
  },
);
