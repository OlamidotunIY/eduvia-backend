import {
  ConflictException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { CommandBus, CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { randomBytes } from 'node:crypto';
import { IUserQueryPort, RedisService } from '@modules/shared';
import { CompleteUserOnboardingCommand, UserType } from '@modules/user';
import { InviteRoleResolverService } from '../../services/invite-role-resolver.service';
import {
  IAuthAccountRepository,
  IGoogleOAuthPort,
  IRegistrationRequestRepository,
  ISessionRepository,
  ITokenPort,
  RegistrationRequest,
  RegistrationRequestId,
  Session,
  SessionId,
} from '../../../domain';
import { AuthenticateGoogleNativeCommand } from './authenticate-google-native.command';
import type { AuthenticateGoogleNativeResult } from './authenticate-google-native.result';

@CommandHandler(AuthenticateGoogleNativeCommand)
export class AuthenticateGoogleNativeHandler implements ICommandHandler<
  AuthenticateGoogleNativeCommand,
  AuthenticateGoogleNativeResult
> {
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

  async execute(
    command: AuthenticateGoogleNativeCommand,
  ): Promise<AuthenticateGoogleNativeResult> {
    const {
      idToken,
      inviteToken,
      inviteKind,
      ipAddress,
      userAgent,
      deviceId,
      deviceName,
      correlationId,
    } = command.payload;
    const identity = await this.googleOAuth.verifyIdToken(idToken);
    const linkedAccount = await this.authAccountRepository.findByProviderAccount(
      'google',
      identity.subject,
    );

    if (!linkedAccount) {
      const existingUser = await this.userQueryPort.getUserByEmail(
        identity.email,
      );
      if (existingUser) {
        throw new ConflictException(
          'An Eduvia account already uses this email. Sign in with its existing method and link Google from account settings.',
        );
      }

      const invitedRole = inviteToken
        ? await this.inviteRoleResolver?.resolveInvitedUserType(
            inviteToken,
            inviteKind,
          )
        : null;

      const request = RegistrationRequest.create({
        id: RegistrationRequestId.create(),
        email: identity.email,
        firstName: identity.firstName,
        lastName: identity.lastName,
        imageUrl: identity.pictureUrl,
        emailVerified: true,
        timezone: 'UTC',
        providerId: 'google',
        providerAccountId: identity.subject,
        passwordHash: null,
        correlationId,
      });
      await this.registrationRequestRepository.save(request);

      const registrationContinuation = randomBytes(32).toString('base64url');
      await this.redis
        .getClient()
        .set(
          `auth:registration:continuation:${request.getId()}`,
          registrationContinuation,
          'EX',
          30 * 60,
        );
      if (invitedRole) {
        await this.redis
          .getClient()
          .set(
            `auth:registration:invite:${request.getId()}`,
            invitedRole,
            'EX',
            30 * 60,
          );
      }

      return {
        registrationStatus: 'pending',
        registrationRequestId: request.getId(),
        registrationContinuation,
      };
    }

    let user = await this.userQueryPort.getUserById(linkedAccount.userId);
    if (!user || user.status === 'suspended') {
      throw new ForbiddenException('This Eduvia account is suspended');
    }

    if (user.onboardingStatus !== 'completed' && inviteToken) {
      const invitedRole = await this.inviteRoleResolver?.resolveInvitedUserType(
        inviteToken,
        inviteKind,
      );
      if (invitedRole) {
        await this.commandBus.execute(
          new CompleteUserOnboardingCommand({
            userId: user.id,
            userType:
              invitedRole === 'parent' ? UserType.PARENT : UserType.TEACHER,
            firstName: user.firstName || identity.firstName || 'Eduvia',
            lastName: user.lastName || identity.lastName || 'User',
            timezone: user.timezone || 'UTC',
            correlationId,
          }),
        );
        user = await this.userQueryPort.getUserById(linkedAccount.userId);
        if (!user || user.status === 'suspended') {
          throw new ForbiddenException('This Eduvia account is suspended');
        }
      }
    }

    const scope = user.onboardingStatus === 'completed' ? 'user' : 'onboarding';
    if (linkedAccount.scope !== scope) {
      linkedAccount.updateScope(scope);
      await this.authAccountRepository.save(linkedAccount);
    }

    if (deviceId?.trim()) {
      await this.sessionRepository.deleteByUserAndDevice(user.id, deviceId);
    }

    const sessionId = SessionId.create();
    const refreshToken = await this.tokenPort.generateRefreshToken();
    await this.sessionRepository.save(
      Session.create({
        id: sessionId,
        userId: user.id,
        token: refreshToken.hash,
        expiresAt: refreshToken.expiresAt,
        ipAddress,
        userAgent,
        deviceId,
        deviceName,
      }),
    );
    const accessToken = await this.tokenPort.generateAccessToken({
      sub: linkedAccount.getId(),
      userId: user.id,
      userType: user.userType,
      scope,
      sessionId: sessionId.value,
    });

    return {
      sessionId: sessionId.value,
      accessToken: accessToken.token,
      accessTokenExpiresAt: accessToken.expiresAt,
      refreshToken: refreshToken.raw,
      refreshTokenExpiresAt: refreshToken.expiresAt,
    };
  }
}
