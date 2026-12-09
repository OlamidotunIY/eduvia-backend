import { Logger } from '@nestjs/common';
import { ObservabilityService } from '../infrastructure/observability/observability.service';

describe('Self-Hosted ObservabilityService', () => {
  it('tracks request counts, 5xx errors, p50/p95 latency, and slow request warnings', () => {
    const obs = new ObservabilityService();
    const warnSpy = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    obs.recordRequest({
      method: 'GET',
      path: '/health',
      statusCode: 200,
      durationMs: 12,
    });
    obs.recordRequest({
      method: 'POST',
      path: '/organizations/org-1/ai/conversations/c1/messages',
      statusCode: 500,
      durationMs: 1800,
      correlationId: 'corr-slow',
    });

    const snap = obs.snapshot();
    expect(snap.totalRequests).toBe(2);
    expect(snap.errorRequests).toBe(1);
    expect(snap.slowRequests).toBe(1);
    expect(snap.p95LatencyMs).toBeGreaterThanOrEqual(1800);
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"http_slow_request"'),
    );
    warnSpy.mockRestore();
  });
});
