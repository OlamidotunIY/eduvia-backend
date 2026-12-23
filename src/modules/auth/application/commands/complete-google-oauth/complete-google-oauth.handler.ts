import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { randomBytes } from 'node:crypto';
import {
  IAuthAccountRepository,
  IGoogleOAuthPort,
  IRegistrationRequestRepository,
  ISessionRepository,
  ITokenPort,
  GoogleOAuthState,
  RegistrationRequest,
  RegistrationRequestId,
  Session,
  SessionId,
} from '../../../domain';
import { IUserQueryPort, RedisService } from '@modules/shared';
import { CompleteUserOnboardingCommand, UserType } from '@modules/user';
import { InviteRoleResolverService } from '../../services/invite-role-resolver.service';
import { CompleteGoogleOAuthCommand } from './complete-google-oauth.command';
import type { AuthTokensResult } from '../login/login.result';
import type { CompleteGoogleOAuthResult } from './complete-google-oauth.result';

@CommandHandler(CompleteGoogleOAuthCommand)
export class CompleteGoogleOAuthHandler implements ICommandHandler<CompleteGoogleOAuthCommand, CompleteGoogleOAuthResult> {
  constructor(
    private readonly googleOAuth: IGoogleOAuthPort,
    private readonly redis: RedisService,
    private readonly authAccountRepository: IAuthAccountRepository,
    private readonly registrationRequestRepository: IRegistrationRequestRepository,
    private readonly userQueryPort: IUserQueryPort,
    private readonly sessionRepository: ISessionRepository,
    private readonly tokenPort: ITokenPort,
    private readonly commandBus: CommandBus,
    @Optional()
    private readonly inviteRoleResolver?: InviteRoleResolverService,
  ) {}

  async execute(command: CompleteGoogleOAuthCommand): Promise<CompleteGoogleOAuthResult> {
    const { code, state, ipAddress, userAgent } = command.payload;
    if (!state) throw new BadRequestException('Missing Google OAuth state');
    const rawState = await this.redis.getClient().getdel(`auth:google-oauth:state:${state}`);
    if (!rawState) throw new UnauthorizedException('Google OAuth state is invalid or expired');
    const storedState = GoogleOAuthState.deserialize(rawState);
    if (!storedState) throw new UnauthorizedException('Google OAuth state is invalid');
    const callback = new URL(
      storedState.returnPath,
      process.env['FRONTEND_APP_URL'] ?? 'https://app.eduvia.name.ng',
    );

    if (!code) {
      return this.errorRedirect(
        callback,
        'Google sign-in was cancelled or did not return an authorization code.',
      );
    }

    try {
    const identity = await this.googleOAuth.exchangeAuthorizationCode({ code, codeVerifier: storedState.codeVerifier });
    const linkedAccount = await this.authAccountRepository.findByProviderAccount('google', identity.subject);

    if (!linkedAccount) {
      const existingUser = await this.userQueryPort.getUserByEmail(identity.email);
      if (existingUser) throw new ConflictException('An Eduvia account already uses this email. Sign in with its existing method and link Google from account settings.');

      const invitedRole = storedState.inviteToken
        ? await this.inviteRoleResolver?.resolveInvitedUserType(
            storedState.inviteToken,
            storedState.inviteKind,
          )
        : null;

      const request = RegistrationRequest.create({
        id: RegistrationRequestId.create(), email: identity.email, firstName: identity.firstName,
        lastName: identity.lastName, imageUrl: identity.pictureUrl, emailVerified: true,
        timezone: 'UTC', providerId: 'google', providerAccountId: identity.subject,
        passwordHash: null, correlationId: state,
      });
      await this.registrationRequestRepository.save(request);
      const registrationContinuation = randomBytes(32).toString('base64url');
      await this.redis.getClient().set(
        `auth:registration:continuation:${request.getId()}`,
        registrationContinuation,
        'EX',
        30 * 60,
      );
      if (invitedRole) {
        await this.redis.getClient().set(
          `auth:registration:invite:${request.getId()}`,
          invitedRole,
          'EX',
          30 * 60,
        );
      }
      callback.searchParams.set('registrationRequestId', request.getId());
      callback.searchParams.set('registrationContinuation', registrationContinuation);
      callback.searchParams.set('registrationStatus', 'pending');
      return { redirectUrl: callback.toString() };
    }

    let user = await this.userQueryPort.getUserById(linkedAccount.userId);
    if (!user || user.status === 'suspended') throw new ForbiddenException('This Eduvia account is suspended');
    if (user.onboardingStatus !== 'completed' && storedState.inviteToken) {
      const invitedRole = await this.inviteRoleResolver?.resolveInvitedUserType(
        storedState.inviteToken,
        storedState.inviteKind,
      );
      if (invitedRole) {
        await this.commandBus.execute(
          new CompleteUserOnboardingCommand({
            userId: user.id,
            userType: invitedRole === 'parent' ? UserType.PARENT : UserType.TEACHER,
            firstName: user.firstName || identity.firstName || 'Eduvia',
            lastName: user.lastName || identity.lastName || 'User',
            timezone: user.timezone || 'UTC',
            correlationId: state,
          }),
        );
        user = await this.userQueryPort.getUserById(linkedAccount.userId);
        if (!user || user.status === 'suspended') throw new ForbiddenException('This Eduvia account is suspended');
      }
    }
    const scope = user.onboardingStatus === 'completed' ? 'user' : 'onboarding';
    if (linkedAccount.scope !== scope) {
      linkedAccount.updateScope(scope);
      await this.authAccountRepository.save(linkedAccount);
    }
    const tokens = await this.issueSession({ authAccountId: linkedAccount.getId(), userId: user.id, userType: user.userType, scope, ipAddress, userAgent });
    const exchangeCode = randomBytes(32).toString('base64url');
    await this.redis.getClient().set(`auth:google-oauth:exchange:${exchangeCode}`, JSON.stringify(tokens), 'EX', 60);
    callback.searchParams.set('oauthCode', exchangeCode);
    return { redirectUrl: callback.toString() };
    } catch (error) {
      return this.errorRedirect(callback, this.publicErrorMessage(error));
    }
  }

  private errorRedirect(callback: URL, message: string): CompleteGoogleOAuthResult {
    callback.searchParams.set('oauthError', message);
    return { redirectUrl: callback.toString() };
  }

  private publicErrorMessage(error: unknown): string {
    if (error instanceof HttpException) {
      return error.message;
    }

    return 'We could not complete Google sign-in. Please try again.';
  }

  private async issueSession(input: { authAccountId: string; userId: string; userType: string; scope: string; ipAddress: string; userAgent: string }): Promise<AuthTokensResult> {
    const sessionId = SessionId.create();
    const refreshToken = await this.tokenPort.generateRefreshToken();
    await this.sessionRepository.save(Session.create({ id: sessionId, userId: input.userId, token: refreshToken.hash, expiresAt: refreshToken.expiresAt, ipAddress: input.ipAddress, userAgent: input.userAgent }));
    const accessToken = await this.tokenPort.generateAccessToken({ sub: input.authAccountId, userId: input.userId, userType: input.userType, scope: input.scope, sessionId: sessionId.value });
    return { sessionId: sessionId.value, accessToken: accessToken.token, accessTokenExpiresAt: accessToken.expiresAt, refreshToken: refreshToken.raw, refreshTokenExpiresAt: refreshToken.expiresAt };
  }
}
