import { SetMetadata } from '@nestjs/common';

export const ORGANIZATION_PERMISSIONS_KEY = 'organizationPermissions';
export const ORGANIZATION_ANY_PERMISSIONS_KEY = 'organizationAnyPermissions';

export const RequireOrganizationPermissions = (...permissions: string[]) =>
  SetMetadata(ORGANIZATION_PERMISSIONS_KEY, permissions);

export const RequireAnyOrganizationPermissions = (...permissions: string[]) =>
  SetMetadata(ORGANIZATION_ANY_PERMISSIONS_KEY, permissions);
