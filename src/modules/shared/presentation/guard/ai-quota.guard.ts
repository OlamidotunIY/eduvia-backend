import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { IBillingQueryPort } from '../../application/port';
import { ALLOW_WITHOUT_AI_QUOTA_KEY } from '../decorators';

@Injectable()
export class AiQuotaGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly moduleRef: ModuleRef,
    @Optional()
    @Inject(IBillingQueryPort)
    private readonly billingQueryPort?: IBillingQueryPort,
  ) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const skipQuota = this.reflector.getAllAndOverride<boolean>(
      ALLOW_WITHOUT_AI_QUOTA_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skipQuota) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const orgId: string | undefined =
      request.organizationId ??
      request.params?.organizationId ??
      request.params?.orgId ??
      request.query?.orgId ??
      request.body?.orgId ??
      request.headers?.['x-organization-id'] ??
      request.headers?.['x-org-id'];

    if (!orgId) {
      throw new ForbiddenException(
        'Organization context is required for AI quota verification.',
      );
    }

    const billingPort =
      this.billingQueryPort ??
      this.moduleRef.get(IBillingQueryPort, { strict: false });
    if (!billingPort) {
      return true;
    }

    const status = await billingPort.getOrgBillingStatus(orgId);
    if (!status || status.isSuspended) {
      throw new ForbiddenException(
        'Organization billing account is inactive or suspended.',
      );
    }

    const remaining = status.aiTokensRemaining;
    if (!status.canAccessAiFeatures) {
      throw new ForbiddenException(
        'AI features require an active subscription plan or purchased AI token pack.',
      );
    }
    if (typeof remaining === 'number' && remaining <= 0) {
      throw new ForbiddenException(
        'Organization AI token limit exhausted. Purchase additional AI tokens or upgrade your subscription plan.',
      );
    }

    request.orgBillingStatus = status;
    return true;
  }
}
