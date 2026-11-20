import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import {
  AiServiceAuthService,
  canonicalJson,
  computeHmacSignature,
} from '../infrastructure/services/ai-service-auth.service';

describe('AiServiceAuthService', () => {
  const makeConfig = (overrides: Record<string, string> = {}) =>
    ({
      get: jest.fn((key: string) => overrides[key]),
    }) as unknown as ConfigService;

  it('produces deterministic canonical JSON sorted recursively across nested keys', () => {
    const serialized = canonicalJson({
      z: 1,
      a: { d: true, b: [2, { y: 'hi', x: 10 }] },
    });
    expect(serialized).toBe('{"a":{"b":[2,{"x":10,"y":"hi"}],"d":true},"z":1}');
  });

  it('mints and verifies teacher context tokens', () => {
    const auth = new AiServiceAuthService(makeConfig());
    const token = auth.mintTeacherContextToken({
      teacherId: 'teacher-1',
      orgId: 'org-1',
      conversationId: 'conv-1',
      sessionId: 'sess-1',
      correlationId: 'corr-1',
      permissionsSnapshot: ['ai:assistant:use'],
      billingTier: 'pro',
    });

    const claims = auth.verifyTeacherContextToken(token);
    expect(claims.teacher_id).toBe('teacher-1');
    expect(claims.org_id).toBe('org-1');
    expect(claims.conversation_id).toBe('conv-1');
    expect(claims.billing_tier).toBe('pro');
  });

  it('verifies valid mutual inbound JWT+HMAC from eduvia-ai and blocks replay jti', async () => {
    const auth = new AiServiceAuthService(makeConfig());
    const now = Math.floor(Date.now() / 1000);
    const serviceSecret = 'dev-service-auth-secret-please-rotate-32ch';
    const hmacSecret = 'dev-service-hmac-secret-please-rotate-32ch';

    const serviceJwt = jwt.sign(
      {
        iss: 'eduvia-ai',
        aud: 'eduvia-backend',
        jti: 'jti-unique-1',
        iat: now,
        exp: now + 60,
      },
      serviceSecret,
      { algorithm: 'HS256' },
    );

    const bodyObj = { role: 'assistant', content: 'Hello', inputMode: 'text' };
    const bodyBytes = Buffer.from(canonicalJson(bodyObj), 'utf8');
    const path = '/internal/ai/conversations/conv-1/messages';
    const sig = computeHmacSignature({
      secret: hmacSecret,
      timestamp: now,
      method: 'POST',
      path,
      bodyBytes,
    });

    const teacherToken = auth.mintTeacherContextToken({
      teacherId: 'teacher-1',
      orgId: 'org-1',
      conversationId: 'conv-1',
      permissionsSnapshot: ['ai:assistant:use'],
      billingTier: 'pro',
    });

    const verified = await auth.verifyInboundRequest({
      headers: {
        'x-eduvia-service-auth': serviceJwt,
        'x-eduvia-timestamp': String(now),
        'x-eduvia-signature': sig,
        'x-eduvia-teacher-context': teacherToken,
      },
      method: 'POST',
      path,
      parsedBody: bodyObj,
    });

    expect(verified.serviceIssuer).toBe('eduvia-ai');
    expect(verified.teacherContext?.teacher_id).toBe('teacher-1');

    await expect(
      auth.verifyInboundRequest({
        headers: {
          'x-eduvia-service-auth': serviceJwt,
          'x-eduvia-timestamp': String(now),
          'x-eduvia-signature': sig,
          'x-eduvia-teacher-context': teacherToken,
        },
        method: 'POST',
        path,
        parsedBody: bodyObj,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired timestamps beyond max skew', async () => {
    const auth = new AiServiceAuthService(makeConfig());
    const stale = Math.floor(Date.now() / 1000) - 120;
    const serviceJwt = jwt.sign(
      {
        iss: 'eduvia-ai',
        aud: 'eduvia-backend',
        jti: 'jti-stale-1',
        iat: stale,
        exp: stale + 300,
      },
      'dev-service-auth-secret-please-rotate-32ch',
      { algorithm: 'HS256' },
    );

    await expect(
      auth.verifyInboundRequest({
        headers: {
          'x-eduvia-service-auth': serviceJwt,
          'x-eduvia-timestamp': String(stale),
          'x-eduvia-signature': 'deadbeef',
        },
        method: 'GET',
        path: '/internal/ai/context',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
