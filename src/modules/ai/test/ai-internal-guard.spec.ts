import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiInternalGuard } from '../presentation/guards/ai-internal.guard';
import { AiServiceAuthService } from '../infrastructure/services/ai-service-auth.service';
import { OrganizationPermission } from '../../org/domain';

describe('AiInternalGuard', () => {
  const makeConfig = () =>
    ({
      get: jest.fn().mockReturnValue(undefined),
    }) as unknown as ConfigService;

  const makeContext = (request: Record<string, any>): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    }) as unknown as ExecutionContext;

  it('allows valid mutual call with live active membership, permission, and AI billing', async () => {
    const authService = new AiServiceAuthService(makeConfig());
    const teacherToken = authService.mintTeacherContextToken({
      teacherId: 'teacher-1',
      orgId: 'org-1',
      conversationId: 'conv-1',
      permissionsSnapshot: [OrganizationPermission.AI_ASSISTANT_USE],
      billingTier: 'pro',
    });

    jest.spyOn(authService, 'verifyInboundRequest').mockResolvedValue({
      serviceIssuer: 'eduvia-ai',
      jti: 'jti-1',
      teacherContext: authService.verifyTeacherContextToken(teacherToken),
    });

    const orgAuthQuery: any = {
      getEffectiveAuthorization: jest.fn().mockResolvedValue({
        membershipId: 'mem-1',
        roleId: 'role-teacher',
        roleName: 'Teacher',
        permissions: [OrganizationPermission.AI_ASSISTANT_USE],
        isActive: true,
      }),
    };
    const billingQuery: any = {
      getOrgBillingStatus: jest.fn().mockResolvedValue({
        canAccessAiFeatures: true,
        isSuspended: false,
        planTier: 'pro',
      }),
    };

    const guard = new AiInternalGuard(authService, orgAuthQuery, billingQuery);
    const req: Record<string, any> = {
      headers: {},
      method: 'GET',
      originalUrl: '/internal/ai/context',
    };

    await expect(guard.canActivate(makeContext(req))).resolves.toBe(true);
    expect(req.aiInternalContext.teacherContext.teacher_id).toBe('teacher-1');
    expect(req.aiInternalContext.billingTier).toBe('pro');
  });

  it('rejects call when live permission lacks AI_ASSISTANT_USE or billing disabled', async () => {
    const authService = new AiServiceAuthService(makeConfig());
    const teacherToken = authService.mintTeacherContextToken({
      teacherId: 'teacher-1',
      orgId: 'org-1',
      conversationId: 'conv-1',
      permissionsSnapshot: [OrganizationPermission.AI_ASSISTANT_USE],
      billingTier: 'pro',
    });

    jest.spyOn(authService, 'verifyInboundRequest').mockResolvedValue({
      serviceIssuer: 'eduvia-ai',
      jti: 'jti-2',
      teacherContext: authService.verifyTeacherContextToken(teacherToken),
    });

    const orgAuthQuery: any = {
      getEffectiveAuthorization: jest.fn().mockResolvedValue({
        membershipId: 'mem-1',
        roleId: 'role-teacher',
        roleName: 'Teacher',
        permissions: [],
        isActive: true,
      }),
    };
    const billingQuery: any = {
      getOrgBillingStatus: jest.fn().mockResolvedValue({
        canAccessAiFeatures: true,
        isSuspended: false,
        planTier: 'pro',
      }),
    };

    const guard = new AiInternalGuard(authService, orgAuthQuery, billingQuery);
    await expect(
      guard.canActivate(
        makeContext({ headers: {}, method: 'GET', url: '/internal/ai/context' }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
