import {
  Injectable,
  Logger,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '@modules/shared';
import * as crypto from 'node:crypto';
import * as jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';

export interface TeacherContextClaims {
  iss: string;
  aud: string;
  teacher_id: string;
  org_id: string;
  conversation_id: string;
  session_id?: string | null;
  correlation_id?: string | null;
  permissions_snapshot: string[];
  billing_tier: string;
  iat: number;
  exp: number;
}

export interface VerifiedInboundServiceCall {
  serviceIssuer: string;
  jti: string;
  teacherContext: TeacherContextClaims | null;
}

const DEFAULT_DEV_SERVICE_AUTH_SECRET =
  'dev-service-auth-secret-please-rotate-32ch';
const DEFAULT_DEV_SERVICE_HMAC_SECRET =
  'dev-service-hmac-secret-please-rotate-32ch';
const DEFAULT_DEV_TEACHER_CONTEXT_SECRET =
  'dev-teacher-context-secret-rotate-32ch';

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeysRecursively(value));
}

function sortKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortKeysRecursively(item));
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const entry = record[key];
      if (entry !== undefined) {
        sorted[key] = sortKeysRecursively(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function computeHmacSignature(params: {
  secret: string;
  timestamp: number | string;
  method: string;
  path: string;
  bodyBytes: Buffer;
}): string {
  const bodyHash = crypto
    .createHash('sha256')
    .update(params.bodyBytes)
    .digest('hex');
  const payload = `${params.timestamp}.${params.method.toUpperCase()}.${params.path}.${bodyHash}`;
  return crypto
    .createHmac('sha256', params.secret)
    .update(payload, 'utf8')
    .digest('hex');
}

@Injectable()
export class AiServiceAuthService {
  private readonly logger = new Logger(AiServiceAuthService.name);
  private readonly fallbackReplayCache = new Map<string, number>();

  private readonly serviceAuthSecret: string;
  private readonly serviceHmacSecret: string;
  private readonly teacherContextSecret: string;
  private readonly serviceIssuer: string;
  private readonly aiAudience: string;
  private readonly expectedAiIssuer: string;
  private readonly backendAudience: string;
  private readonly jwtTtlSeconds: number;
  private readonly maxSkewSeconds: number;
  private readonly replayTtlSeconds: number;

  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly redisService?: RedisService,
  ) {
    const nodeEnv =
      this.configService.get<string>('NODE_ENV') ?? 'development';
    const isStrictEnv = nodeEnv === 'production' || nodeEnv === 'staging';

    this.serviceAuthSecret = this.resolveSecret(
      'AI_SERVICE_AUTH_SECRET',
      DEFAULT_DEV_SERVICE_AUTH_SECRET,
      isStrictEnv,
    );
    this.serviceHmacSecret = this.resolveSecret(
      'AI_SERVICE_HMAC_SECRET',
      DEFAULT_DEV_SERVICE_HMAC_SECRET,
      isStrictEnv,
    );
    this.teacherContextSecret = this.resolveSecret(
      'AI_TEACHER_CONTEXT_SECRET',
      DEFAULT_DEV_TEACHER_CONTEXT_SECRET,
      isStrictEnv,
    );

    this.serviceIssuer =
      this.configService.get<string>('AI_BACKEND_ISSUER') ?? 'eduvia-backend';
    this.aiAudience =
      this.configService.get<string>('AI_SERVICE_AUDIENCE') ?? 'eduvia-ai';
    this.expectedAiIssuer =
      this.configService.get<string>('AI_EXPECTED_PEER_ISSUER') ?? 'eduvia-ai';
    this.backendAudience =
      this.configService.get<string>('AI_BACKEND_AUDIENCE') ?? 'eduvia-backend';
    this.jwtTtlSeconds = Number(
      this.configService.get<string>('AI_SERVICE_JWT_TTL_SECONDS') ?? 60,
    );
    this.maxSkewSeconds = Number(
      this.configService.get<string>('AI_SIGNATURE_MAX_SKEW_SECONDS') ?? 30,
    );
    this.replayTtlSeconds = Number(
      this.configService.get<string>('AI_REPLAY_TTL_SECONDS') ?? 120,
    );
  }

  private resolveSecret(
    envKey: string,
    devDefault: string,
    isStrictEnv: boolean,
  ): string {
    const value = this.configService.get<string>(envKey)?.trim();
    if (value && value.length >= 32) {
      return value;
    }
    if (isStrictEnv) {
      throw new Error(
        `${envKey} must be configured with at least 32 characters in production/staging.`,
      );
    }
    if (value && value.length > 0 && value.length < 32) {
      throw new Error(`${envKey} must be at least 32 characters long.`);
    }
    return devDefault;
  }

  public mintTeacherContextToken(params: {
    teacherId: string;
    orgId: string;
    conversationId: string;
    sessionId?: string | null;
    correlationId?: string | null;
    permissionsSnapshot: string[];
    billingTier: string;
    ttlSeconds?: number;
  }): string {
    const now = Math.floor(Date.now() / 1000);
    const ttl = params.ttlSeconds ?? 120;
    const payload: TeacherContextClaims = {
      iss: this.serviceIssuer,
      aud: this.aiAudience,
      teacher_id: params.teacherId,
      org_id: params.orgId,
      conversation_id: params.conversationId,
      session_id: params.sessionId ?? null,
      correlation_id: params.correlationId ?? null,
      permissions_snapshot: params.permissionsSnapshot,
      billing_tier: params.billingTier,
      iat: now,
      exp: now + ttl,
    };

    return jwt.sign(payload, this.teacherContextSecret, {
      algorithm: 'HS256',
    });
  }

  public verifyTeacherContextToken(token: string): TeacherContextClaims {
    if (!token) {
      throw new UnauthorizedException('Missing X-Eduvia-Teacher-Context.');
    }
    try {
      const claims = jwt.verify(token, this.teacherContextSecret, {
        algorithms: ['HS256'],
        issuer: this.serviceIssuer,
        audience: this.aiAudience,
      }) as TeacherContextClaims;

      if (!claims.teacher_id || !claims.org_id || !claims.conversation_id) {
        throw new UnauthorizedException('Incomplete teacher context claims.');
      }
      return claims;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid or expired teacher context.');
    }
  }

  public signOutboundHeaders(params: {
    method: string;
    path: string;
    body?: unknown;
    correlationId?: string;
    teacherContextToken?: string;
    idempotencyKey?: string;
  }): Record<string, string> {
    const now = Math.floor(Date.now() / 1000);
    const serviceToken = jwt.sign(
      {
        iss: this.serviceIssuer,
        aud: this.aiAudience,
        jti: uuidv4(),
        iat: now,
        exp: now + this.jwtTtlSeconds,
      },
      this.serviceAuthSecret,
      { algorithm: 'HS256' },
    );

    const bodyBytes =
      params.body !== undefined && params.body !== null
        ? Buffer.from(canonicalJson(params.body), 'utf8')
        : Buffer.alloc(0);

    const signature = computeHmacSignature({
      secret: this.serviceHmacSecret,
      timestamp: now,
      method: params.method,
      path: params.path,
      bodyBytes,
    });

    const headers: Record<string, string> = {
      'X-Eduvia-Service-Auth': serviceToken,
      'X-Eduvia-Timestamp': String(now),
      'X-Eduvia-Signature': signature,
      'X-Correlation-Id': params.correlationId || uuidv4(),
    };

    if (params.teacherContextToken) {
      headers['X-Eduvia-Teacher-Context'] = params.teacherContextToken;
    }
    if (params.idempotencyKey) {
      headers['Idempotency-Key'] = params.idempotencyKey;
    }

    return headers;
  }

  public async verifyInboundRequest(params: {
    headers: Record<string, string | string[] | undefined>;
    method: string;
    path: string;
    rawBody?: Buffer;
    parsedBody?: unknown;
  }): Promise<VerifiedInboundServiceCall> {
    const serviceToken = this.readHeader(
      params.headers,
      'x-eduvia-service-auth',
    );
    const timestampHeader = this.readHeader(
      params.headers,
      'x-eduvia-timestamp',
    );
    const signatureHeader = this.readHeader(
      params.headers,
      'x-eduvia-signature',
    );
    const teacherContextToken = this.readHeader(
      params.headers,
      'x-eduvia-teacher-context',
    );

    if (!serviceToken || !timestampHeader || !signatureHeader) {
      throw new UnauthorizedException(
        'Missing required internal AI authentication headers.',
      );
    }

    const timestamp = Number(timestampHeader);
    if (!Number.isFinite(timestamp)) {
      throw new UnauthorizedException('Invalid X-Eduvia-Timestamp header.');
    }

    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestamp) > this.maxSkewSeconds) {
      throw new UnauthorizedException('Request signature timestamp expired.');
    }

    let decodedService: jwt.JwtPayload;
    try {
      decodedService = jwt.verify(serviceToken, this.serviceAuthSecret, {
        algorithms: ['HS256'],
        issuer: this.expectedAiIssuer,
        audience: this.backendAudience,
      }) as jwt.JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid X-Eduvia-Service-Auth token.');
    }

    const jti = decodedService.jti;
    if (!jti || typeof jti !== 'string') {
      throw new UnauthorizedException('Service token missing jti claim.');
    }

    const signatureValid = this.verifyHmacWithBodyCandidates({
      timestamp,
      method: params.method,
      path: params.path,
      signatureHeader,
      rawBody: params.rawBody,
      parsedBody: params.parsedBody,
    });
    if (!signatureValid) {
      throw new UnauthorizedException('Invalid X-Eduvia-Signature HMAC.');
    }

    const freshJti = await this.consumeReplayJti(jti);
    if (!freshJti) {
      throw new UnauthorizedException('Replay detected for service token jti.');
    }

    const teacherContext = teacherContextToken
      ? this.verifyTeacherContextToken(teacherContextToken)
      : null;

    return {
      serviceIssuer: String(decodedService.iss),
      jti,
      teacherContext,
    };
  }

  private verifyHmacWithBodyCandidates(params: {
    timestamp: number;
    method: string;
    path: string;
    signatureHeader: string;
    rawBody?: Buffer;
    parsedBody?: unknown;
  }): boolean {
    const candidates: Buffer[] = [];
    if (params.rawBody !== undefined) {
      candidates.push(params.rawBody);
    }

    const hasParsedBody =
      params.parsedBody !== undefined &&
      params.parsedBody !== null &&
      (typeof params.parsedBody !== 'object' ||
        Object.keys(params.parsedBody as Record<string, unknown>).length > 0);

    if (hasParsedBody) {
      candidates.push(Buffer.from(canonicalJson(params.parsedBody), 'utf8'));
    } else if (candidates.length === 0) {
      candidates.push(Buffer.alloc(0));
    }

    const providedBuffer = Buffer.from(
      params.signatureHeader.trim().toLowerCase(),
      'utf8',
    );

    return candidates.some((bodyBytes) => {
      const expectedHex = computeHmacSignature({
        secret: this.serviceHmacSecret,
        timestamp: params.timestamp,
        method: params.method,
        path: params.path,
        bodyBytes,
      });
      const expectedBuffer = Buffer.from(expectedHex, 'utf8');
      return (
        providedBuffer.length === expectedBuffer.length &&
        crypto.timingSafeEqual(providedBuffer, expectedBuffer)
      );
    });
  }

  private async consumeReplayJti(jti: string): Promise<boolean> {
    const key = `eduvia:ai:jti:${jti}`;
    const redisClient = this.redisService?.getClient();
    if (redisClient && redisClient.status === 'ready') {
      try {
        const result = await redisClient.set(
          key,
          '1',
          'EX',
          this.replayTtlSeconds,
          'NX',
        );
        return result === 'OK';
      } catch (error) {
        this.logger.warn(
          `Redis replay check failed (${(error as Error).message}); falling back to process cache.`,
        );
      }
    }

    const nowMs = Date.now();
    for (const [cachedKey, expiresAt] of this.fallbackReplayCache.entries()) {
      if (expiresAt <= nowMs) {
        this.fallbackReplayCache.delete(cachedKey);
      }
    }
    if (this.fallbackReplayCache.has(key)) {
      return false;
    }
    this.fallbackReplayCache.set(
      key,
      nowMs + this.replayTtlSeconds * 1000,
    );
    return true;
  }

  private readHeader(
    headers: Record<string, string | string[] | undefined>,
    name: string,
  ): string | undefined {
    const direct = headers[name] ?? headers[name.toLowerCase()];
    if (Array.isArray(direct)) {
      return direct[0];
    }
    return direct;
  }
}
