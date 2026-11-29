import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../infrastructure/prisma.service';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { CurrentUserPayload } from '../decorators';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly redisService: RedisService,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);
    if (!token) {
      throw new UnauthorizedException();
    }
    try {
      const payload = await this.jwtService.verifyAsync<CurrentUserPayload>(
        token,
      );

      if (!payload.jti || !payload.sessionId || !payload.userId) {
        throw new UnauthorizedException();
      }

      const client = this.redisService.getClient();
      const [isRevoked, sessionExists] = await Promise.all([
        client.exists(`revoked:${payload.jti}`),
        client.exists(`auth:session:${payload.sessionId}`),
      ]);

      if (isRevoked || !sessionExists) {
        throw new UnauthorizedException();
      }

      let resolvedPayload = payload;
      if (
        payload.scope === 'onboarding' &&
        !['/me', '/users/me/onboarding', '/logout'].includes(request.path)
      ) {
        const userRecord = this.prisma
          ? await this.prisma.user.findUnique({
              where: { id: payload.userId },
              select: { onboardingStatus: true },
            })
          : null;

        if (userRecord?.onboardingStatus === 'completed') {
          resolvedPayload = { ...payload, scope: 'user' };
        } else {
          throw new ForbiddenException(
            'Complete onboarding before accessing this resource',
          );
        }
      }

      request['user'] = resolvedPayload;
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException();
    }
    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
