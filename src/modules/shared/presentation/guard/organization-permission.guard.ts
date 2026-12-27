import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { IOrganizationAuthorizationQueryPort } from '../../application/port';
import {
  ORGANIZATION_ANY_PERMISSIONS_KEY,
  ORGANIZATION_PERMISSIONS_KEY,
} from '../decorators';
import type { CurrentUserPayload } from '../decorators';

@Injectable()
export class OrganizationPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAll =
      this.reflector.getAllAndOverride<string[]>(
        ORGANIZATION_PERMISSIONS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const requiredAny =
      this.reflector.getAllAndOverride<string[]>(
        ORGANIZATION_ANY_PERMISSIONS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    if (!requiredAll.length && !requiredAny.length) return true;

    const request = context.switchToHttp().getRequest();
    const organizationId =
      (request.params.organizationId as string | undefined) ??
      (request.params.orgId as string | undefined) ??
      (request.query.orgId as string | undefined) ??
      (request.body?.orgId as string | undefined) ??
      (request.headers['x-organization-id'] as string | undefined) ??
      (request.headers['x-org-id'] as string | undefined);
    const currentUser = request.user as CurrentUserPayload | undefined;
    if (!organizationId || !currentUser?.userId) {
      throw new ForbiddenException('Organization context is required');
    }

    const authorizationQuery = this.moduleRef.get(
      IOrganizationAuthorizationQueryPort,
      { strict: false },
    );
    const authorization = await authorizationQuery.getEffectiveAuthorization(
      organizationId,
      currentUser.userId,
    );
    const hasAll = requiredAll.every((permission) =>
      authorization?.permissions.includes(permission),
    );
    const hasAny =
      !requiredAny.length ||
      requiredAny.some((permission) =>
        authorization?.permissions.includes(permission),
      );
    if (!authorization?.isActive || !hasAll || !hasAny) {
      throw new ForbiddenException(
        'You do not have permission to perform this organization action',
      );
    }

    request.organizationAuthorization = authorization;
    request.organizationId = organizationId;
    return true;
  }
}
