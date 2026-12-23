import { Injectable } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PrismaService, RedisService } from '@modules/shared';
import {
  ChangePasswordDto,
  LoginDto,
  LogoutDto,
  RequestPasswordResetDto,
  ResendOtpDto,
  RefreshTokenDto,
  VerifyOtpDto,
  GoogleAuthorizationDto,
  GoogleNativeAuthDto,
  GoogleTokenExchangeDto,
  RegisterEmailDto,
} from '../dto/auth.dto';
import {
  AuthenticateGoogleNativeCommand,
  ChangePasswordCommand,
  LoginCommand,
  LogoutCommand,
  RequestPasswordResetCommand,
  RefreshSessionCommand,
  ResendOtpCommand,
  CompleteVerificationCommand,
  StartGoogleOAuthCommand,
  CompleteGoogleOAuthCommand,
  ExchangeGoogleOAuthCommand,
  StartEmailRegistrationCommand,
  GetCurrentUserBootstrapQuery,
  GetRegistrationStatusQuery,
} from '../../application';

@Injectable()
export class AuthService {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getCurrentUserBootstrap(userId: string) {
    return this.queryBus.execute(new GetCurrentUserBootstrapQuery({ userId }));
  }

  async getRegistrationStatus(
    registrationRequestId: string,
    registrationContinuation: string,
  ) {
    return this.queryBus.execute(
      new GetRegistrationStatusQuery({
        registrationRequestId,
        registrationContinuation,
      }),
    );
  }

  async beginGoogle(dto: GoogleAuthorizationDto) {
    return this.commandBus.execute(
      new StartGoogleOAuthCommand({
        intent: dto.intent,
        returnPath: dto.returnPath,
        loginHint: dto.loginHint,
        inviteToken: dto.inviteToken,
        inviteKind: dto.inviteKind,
      }),
    );
  }

  async completeGoogle(
    code: string | undefined,
    state: string | undefined,
    ipAddress: string,
    userAgent: string,
  ) {
    return this.commandBus.execute(
      new CompleteGoogleOAuthCommand({ code, state, ipAddress, userAgent }),
    );
  }

  async exchangeGoogle(dto: GoogleTokenExchangeDto) {
    return this.commandBus.execute(new ExchangeGoogleOAuthCommand(dto));
  }

  async authenticateGoogleNative(
    dto: GoogleNativeAuthDto,
    ipAddress: string,
    userAgent: string,
    correlationId: string,
    deviceId?: string,
    deviceName?: string,
  ) {
    return this.commandBus.execute(
      new AuthenticateGoogleNativeCommand({
        idToken: dto.idToken,
        intent: dto.intent,
        inviteToken: dto.inviteToken,
        inviteKind: dto.inviteKind,
        ipAddress,
        userAgent,
        deviceId,
        deviceName,
        correlationId,
      }),
    );
  }

  async login(
    dto: LoginDto,
    ipAddress: string,
    userAgent: string,
    correlationId: string,
    deviceId?: string,
    deviceName?: string,
  ) {
    return this.commandBus.execute(
      new LoginCommand({
        email: dto.email,
        passwordRaw: dto.password,
        ipAddress,
        userAgent,
        deviceId,
        deviceName,
        correlationId,
      }),
    );
  }

  async registerEmail(dto: RegisterEmailDto, correlationId: string) {
    return this.commandBus.execute(
      new StartEmailRegistrationCommand({
        email: dto.email,
        passwordRaw: dto.password,
        firstName: dto.firstName,
        lastName: dto.lastName,
        timezone: dto.timezone,
        inviteToken: dto.inviteToken,
        inviteKind: dto.inviteKind,
        correlationId,
      }),
    );
  }

  async refresh(
    dto: RefreshTokenDto,
    ipAddress: string,
    userAgent: string,
    deviceId?: string,
    deviceName?: string,
  ) {
    return this.commandBus.execute(
      new RefreshSessionCommand({
        sessionId: dto.sessionId,
        refreshToken: dto.refreshToken,
        ipAddress,
        userAgent,
        deviceId,
        deviceName,
      }),
    );
  }

  async logout(dto: LogoutDto, correlationId: string) {
    await this.commandBus.execute(
      new LogoutCommand({
        sessionId: dto.sessionId,
        jti: dto.jti,
        correlationId,
      }),
    );
  }

  async verifyOtp(
    dto: VerifyOtpDto,
    ipAddress: string,
    userAgent: string,
    correlationId: string,
    deviceId?: string,
    deviceName?: string,
  ) {
    return this.commandBus.execute(
      new CompleteVerificationCommand({
        email: dto.email,
        code: dto.code,
        ipAddress,
        userAgent,
        deviceId,
        deviceName,
        correlationId,
      }),
    );
  }

  async resendOtp(dto: ResendOtpDto, correlationId: string) {
    await this.commandBus.execute(
      new ResendOtpCommand({
        email: dto.email,
        correlationId,
      }),
    );
  }

  async requestPasswordReset(
    dto: RequestPasswordResetDto,
    correlationId: string,
  ) {
    await this.commandBus.execute(
      new RequestPasswordResetCommand({
        email: dto.email,
        correlationId,
      }),
    );
  }

  async changePassword(dto: ChangePasswordDto) {
    await this.commandBus.execute(
      new ChangePasswordCommand({
        email: dto.email,
        code: dto.code,
        newPassword: dto.newPassword,
      }),
    );
  }

  async listSessions(
    userId: string,
    currentSessionId?: string,
    deviceContext?: {
      ipAddress?: string;
      userAgent?: string;
      deviceId?: string;
      deviceName?: string;
    },
  ) {
    const deviceId = deviceContext?.deviceId?.trim();
    const deviceName = deviceContext?.deviceName?.trim();

    if (currentSessionId && deviceId) {
      await this.prisma.session
        .updateMany({
          where: { id: currentSessionId, userId },
          data: {
            deviceId,
            ...(deviceName ? { deviceName } : {}),
            ...(deviceContext?.ipAddress
              ? { ipAddress: deviceContext.ipAddress }
              : {}),
            ...(deviceContext?.userAgent
              ? { userAgent: deviceContext.userAgent }
              : {}),
          },
        })
        .catch(() => undefined);

      const duplicates = await this.prisma.session.findMany({
        where: {
          userId,
          deviceId,
          id: { not: currentSessionId },
        },
        select: { id: true },
      });
      if (duplicates.length > 0) {
        await Promise.all(
          duplicates.map((d) =>
            this.redis
              .getClient()
              .del(`auth:session:${d.id}`)
              .catch(() => undefined),
          ),
        );
        await this.prisma.session.deleteMany({
          where: { id: { in: duplicates.map((d) => d.id) }, userId },
        });
      }
    }

    const sessions = await this.prisma.session.findMany({
      where: {
        userId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return sessions.map((s) => ({
      id: s.id,
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      ipAddress: s.ipAddress,
      userAgent: s.userAgent,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
      isCurrent: s.id === currentSessionId,
    }));
  }

  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.session.deleteMany({
      where: { id: sessionId, userId },
    });
    await this.redis.getClient().del(`auth:session:${sessionId}`).catch(() => undefined);
    return { revoked: true };
  }
}
