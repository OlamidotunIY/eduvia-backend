import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  AuthAccount,
  AuthAccountId,
  GoogleOAuthIntent,
  GoogleOAuthState,
} from '../../../domain';
import {
  AuthGuard,
  StructuredExceptionFilter,
} from '@modules/shared';
import { CompleteGoogleOAuthCommand } from './complete-google-oauth.command';
import { CompleteGoogleOAuthHandler } from './complete-google-oauth.handler';

describe('Google OAuth onboarding scope & AuthGuard regression', () => {
  it('issues user scope and upgrades stale onboarding scope when user completed onboarding', async () => {
    const linkedAccount = AuthAccount.createOAuthAccount({
      id: AuthAccountId.create(),
      accountId: 'google-sub-1',
      providerId: 'google',
      userId: 'user-1',
      scope: 'onboarding',
    });

    const redisClient = {
      getdel: jest.fn().mockResolvedValue(
        GoogleOAuthState.create({
          codeVerifier: 'verifier-1',
          intent: GoogleOAuthIntent.LOGIN,
          returnPath: '/auth/oauth/callback',
        }).serialize(),
      ),
      set: jest.fn().mockResolvedValue('OK'),
    };
    const googleOAuth = {
      exchangeAuthorizationCode: jest.fn().mockResolvedValue({
        subject: 'google-sub-1',
        email: 'teacher@example.com',
        firstName: 'Ada',
        lastName: 'Lovelace',
      }),
    };
    const authAccountRepository = {
      findByProviderAccount: jest.fn().mockResolvedValue(linkedAccount),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const userQueryPort = {
      getUserById: jest.fn().mockResolvedValue({
        id: 'user-1',
        userType: 'teacher',
        status: 'active',
        onboardingStatus: 'completed',
      }),
    };
    const sessionRepository = {
      save: jest.fn().mockResolvedValue(undefined),
    };
    const tokenPort = {
      generateRefreshToken: jest.fn().mockResolvedValue({
        raw: 'raw-refresh',
        hash: 'hash-refresh',
        expiresAt: new Date(Date.now() + 60_000),
      }),
      generateAccessToken: jest.fn().mockResolvedValue({
        token: 'access-token',
        jti: 'jti-1',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    };

    const handler = new CompleteGoogleOAuthHandler(
      googleOAuth as never,
      { getClient: () => redisClient } as never,
      authAccountRepository as never,
      {} as never,
      userQueryPort as never,
      sessionRepository as never,
      tokenPort as never,
    );

    const result = await handler.execute(
      new CompleteGoogleOAuthCommand({
        code: 'oauth-code',
        state: 'state-1',
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
      }),
    );

    expect(result.redirectUrl).toContain('oauthCode=');
    expect(tokenPort.generateAccessToken).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-1',
        scope: 'user',
      }),
    );
    expect(linkedAccount.scope).toBe('user');
    expect(authAccountRepository.save).toHaveBeenCalledWith(linkedAccount);
  });

  it('keeps onboarding scope when user onboarding is still pending', async () => {
    const linkedAccount = AuthAccount.createOAuthAccount({
      id: AuthAccountId.create(),
      accountId: 'google-sub-2',
      providerId: 'google',
      userId: 'user-2',
      scope: 'onboarding',
    });

    const redisClient = {
      getdel: jest.fn().mockResolvedValue(
        GoogleOAuthState.create({
          codeVerifier: 'verifier-2',
          intent: GoogleOAuthIntent.LOGIN,
          returnPath: '/auth/oauth/callback',
        }).serialize(),
      ),
      set: jest.fn().mockResolvedValue('OK'),
    };
    const tokenPort = {
      generateRefreshToken: jest.fn().mockResolvedValue({
        raw: 'raw-refresh',
        hash: 'hash-refresh',
        expiresAt: new Date(Date.now() + 60_000),
      }),
      generateAccessToken: jest.fn().mockResolvedValue({
        token: 'access-token',
        jti: 'jti-2',
        expiresAt: new Date(Date.now() + 60_000),
      }),
    };

    const handler = new CompleteGoogleOAuthHandler(
      {
        exchangeAuthorizationCode: jest.fn().mockResolvedValue({
          subject: 'google-sub-2',
          email: 'pending@example.com',
          firstName: 'Pending',
          lastName: 'User',
        }),
      } as never,
      { getClient: () => redisClient } as never,
      {
        findByProviderAccount: jest.fn().mockResolvedValue(linkedAccount),
        save: jest.fn(),
      } as never,
      {} as never,
      {
        getUserById: jest.fn().mockResolvedValue({
          id: 'user-2',
          userType: 'pending',
          status: 'active',
          onboardingStatus: 'pending',
        }),
      } as never,
      { save: jest.fn().mockResolvedValue(undefined) } as never,
      tokenPort as never,
    );

    await handler.execute(
      new CompleteGoogleOAuthCommand({
        code: 'oauth-code',
        state: 'state-2',
        ipAddress: '127.0.0.1',
        userAgent: 'jest',
      }),
    );

    expect(tokenPort.generateAccessToken).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-2',
        scope: 'onboarding',
      }),
    );
  });

  it('allows stale onboarding-scoped tokens when DB onboardingStatus is completed', async () => {
    const request: Record<string, unknown> = {
      path: '/organizations/org-1/classrooms',
      headers: { authorization: 'Bearer test-token' },
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    const guard = new AuthGuard(
      {
        verifyAsync: jest.fn().mockResolvedValue({
          jti: 'jti-1',
          sessionId: 'sess-1',
          userId: 'user-1',
          userType: 'teacher',
          scope: 'onboarding',
        }),
      } as never,
      {
        getClient: () => ({
          exists: jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1),
        }),
      } as never,
      {
        user: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ onboardingStatus: 'completed' }),
        },
      } as never,
    );

    const allowed = await guard.canActivate(context as never);
    expect(allowed).toBe(true);
    expect(request['user']).toEqual(
      expect.objectContaining({ scope: 'user' }),
    );
  });

  it('still blocks non-onboarding routes when DB onboardingStatus is pending', async () => {
    const request: Record<string, unknown> = {
      path: '/organizations/org-1/classrooms',
      headers: { authorization: 'Bearer test-token' },
    };
    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    };
    const guard = new AuthGuard(
      {
        verifyAsync: jest.fn().mockResolvedValue({
          jti: 'jti-1',
          sessionId: 'sess-1',
          userId: 'user-2',
          userType: 'pending',
          scope: 'onboarding',
        }),
      } as never,
      {
        getClient: () => ({
          exists: jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(1),
        }),
      } as never,
      {
        user: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ onboardingStatus: 'pending' }),
        },
      } as never,
    );

    await expect(guard.canActivate(context as never)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('logs readable failure reasons including validation message arrays in StructuredExceptionFilter', () => {
    const filter = new StructuredExceptionFilter();
    const warnSpy = jest
      .spyOn((filter as unknown as { logger: { warn: jest.Mock } }).logger, 'warn')
      .mockImplementation(() => undefined);

    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          path: '/organizations/org-1/classrooms',
          headers: {},
          correlationId: 'corr-1',
        }),
        getResponse: () => ({ status }),
      }),
    };

    filter.catch(
      new BadRequestException(['name should not be empty']),
      host as never,
    );

    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining(
        '[HTTP 400] POST /organizations/org-1/classrooms - BadRequestException: name should not be empty',
      ),
    );
    expect(status).toHaveBeenCalledWith(400);
  });
});
