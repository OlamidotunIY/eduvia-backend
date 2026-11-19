import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { WsException } from '@nestjs/websockets';
import { Socket } from 'socket.io';
import { RedisService } from '@modules/shared';

export interface WsAuthPayload {
  sub: string;
  userId: string;
  email?: string;
  userType?: string;
  scope?: string;
  orgId?: string;
  deviceId?: string;
  sessionId?: string;
  jti?: string;
}

declare module 'socket.io' {
  interface Socket {
    auth: WsAuthPayload;
  }
}

@Injectable()
export class WsJwtGuard implements CanActivate {
  private readonly secret: string;

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Optional() private readonly redisService?: RedisService,
  ) {
    const secret =
      this.configService.get<string>('JWT_SECRET') ??
      this.configService.get<string>('JWT_ACCESS_SECRET');
    if (!secret && process.env.NODE_ENV !== 'test') {
      throw new Error('JWT_SECRET or JWT_ACCESS_SECRET must be configured');
    }
    this.secret = secret ?? 'test-only-ws-jwt-secret';
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const client: Socket = context.switchToWs().getClient();
    await this.authenticate(client);
    return true;
  }

  async authenticate(client: Socket): Promise<WsAuthPayload> {
    const token =
      client.handshake.auth?.token ||
      (typeof client.handshake.headers?.authorization === 'string'
        ? client.handshake.headers.authorization.replace('Bearer ', '')
        : null);

    if (!token) {
      throw new WsException('Missing authentication token');
    }

    try {
      const payload = await this.jwtService.verifyAsync<WsAuthPayload>(token, {
        secret: this.secret,
      });

      if (this.redisService) {
        const redisClient = this.redisService.getClient();
        if (payload.jti) {
          const isRevoked = await redisClient.exists(`revoked:${payload.jti}`);
          if (isRevoked) {
            throw new WsException('Authentication token has been revoked');
          }
        }
        if (payload.sessionId) {
          const sessionExists = await redisClient.exists(
            `auth:session:${payload.sessionId}`,
          );
          if (!sessionExists) {
            throw new WsException('Authentication session expired');
          }
        }
      }

      client.auth = payload;

      // Auto-join user room for targeted notifications & direct messages
      const userId = payload.userId || payload.sub;
      client.join(`user:${userId}`);

      if (payload.orgId) {
        client.join(`org:${payload.orgId}`);
      }

      return payload;
    } catch (err) {
      if (err instanceof WsException) {
        throw err;
      }
      throw new WsException('Invalid or expired authentication token');
    }
  }
}
