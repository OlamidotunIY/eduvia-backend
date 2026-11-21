import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  IBillingQueryPort,
  IOrganizationAuthorizationQueryPort,
} from '@modules/shared';
import { OrganizationPermission } from '../../../org/domain';
import {
  AiServiceAuthService,
  TeacherContextClaims,
} from '../../infrastructure/services/ai-service-auth.service';

export interface AiInternalRequestContext {
  serviceIssuer: string;
  jti: string;
  teacherContext: TeacherContextClaims;
  livePermissions: string[];
  billingTier: string;
}

@Injectable()
export class AiInternalGuard implements CanActivate {
  constructor(
    private readonly authService: AiServiceAuthService,
    private readonly orgAuthorizationQuery: IOrganizationAuthorizationQueryPort,
    private readonly billingQuery: IBillingQueryPort,
  ) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const verified = await this.authService.verifyInboundRequest({
      headers: request.headers ?? {},
      method: request.method,
      path: request.originalUrl || request.url,
      rawBody: request.rawBody,
      parsedBody: request.body,
    });

    const teacherContext = verified.teacherContext;
    if (!teacherContext) {
      throw new UnauthorizedException(
        'Internal AI endpoint requires X-Eduvia-Teacher-Context.',
      );
    }

    const authorization =
      await this.orgAuthorizationQuery.getEffectiveAuthorization(
        teacherContext.org_id,
        teacherContext.teacher_id,
      );
    if (!authorization || !authorization.isActive) {
      throw new ForbiddenException(
        'Teacher is no longer an active member of this organization.',
      );
    }

    if (
      !authorization.permissions.includes(
        OrganizationPermission.AI_ASSISTANT_USE,
      )
    ) {
      throw new ForbiddenException(
        'Teacher lacks AI_ASSISTANT_USE permission in this organization.',
      );
    }

    const billingStatus = await this.billingQuery.getOrgBillingStatus(
      teacherContext.org_id,
    );
    if (
      !billingStatus ||
      billingStatus.isSuspended ||
      !billingStatus.canAccessAiFeatures
    ) {
      throw new ForbiddenException(
        'AI assistant features are not enabled for this organization billing plan.',
      );
    }
    if (
      typeof billingStatus.aiTokensRemaining === 'number' &&
      billingStatus.aiTokensRemaining <= 0
    ) {
      throw new ForbiddenException(
        'Organization AI token quota exhausted. Purchase additional AI tokens or upgrade your subscription plan.',
      );
    }

    request.aiInternalContext = {
      serviceIssuer: verified.serviceIssuer,
      jti: verified.jti,
      teacherContext,
      livePermissions: authorization.permissions,
      billingTier: billingStatus.planTier,
    } satisfies AiInternalRequestContext;

    return true;
  }
}
