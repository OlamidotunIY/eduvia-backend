import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { RATE_LIMIT_KEY, type RateLimitOptions } from '../decorators';

interface MemoryBucket {
  count: number;
  expiresAt: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly defaultLimit = 120;
  private readonly defaultTtlSeconds = 60;
  private readonly memoryBuckets = new Map<string, MemoryBucket>();

  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly redisService?: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.RATE_LIMIT_ENABLED !== 'true'
    ) {
      return true;
    }

    if (context.getType() !== 'http') {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const path = String(request.path ?? request.url ?? '');

    if (path === '/health' || path === '/docs' || path.startsWith('/docs/')) {
      return true;
    }

    const metadata = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    const limit =
      metadata?.limit ??
      (path.startsWith('/auth') || path.startsWith('/ai')
        ? 30
        : this.defaultLimit);
    const ttlSeconds = metadata?.ttlSeconds ?? this.defaultTtlSeconds;

    const actor =
      request.user?.userId ??
      request.ip ??
      request.headers?.['x-forwarded-for'] ??
      'anonymous';
    const key = `ratelimit:${actor}:${context.getClass().name}:${context.getHandler().name}`;

    const count = await this.incrementCounter(key, ttlSeconds);

    if (typeof response?.setHeader === 'function') {
      response.setHeader('X-RateLimit-Limit', String(limit));
      response.setHeader(
        'X-RateLimit-Remaining',
        String(Math.max(0, limit - count)),
      );
    }

    if (count > limit) {
      throw new HttpException(
        'Too many requests. Please slow down and try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private async incrementCounter(
    key: string,
    ttlSeconds: number,
  ): Promise<number> {
    if (this.redisService) {
      try {
        const client = this.redisService.getClient();
        const count = await client.incr(key);
        if (count === 1) {
          await client.expire(key, ttlSeconds);
        }
        return count;
      } catch {
        // Fall back to in-memory counter if Redis is unavailable
      }
    }

    const now = Date.now();
    const existing = this.memoryBuckets.get(key);
    if (!existing || existing.expiresAt <= now) {
      this.memoryBuckets.set(key, {
        count: 1,
        expiresAt: now + ttlSeconds * 1000,
      });
      return 1;
    }

    existing.count += 1;
    return existing.count;
  }
}
