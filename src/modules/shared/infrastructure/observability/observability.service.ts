import { Injectable, Logger } from '@nestjs/common';
import {
  collectDefaultMetrics,
  Counter,
  Histogram,
  Registry,
} from 'prom-client';

export interface ObservabilitySnapshot {
  totalRequests: number;
  errorRequests: number;
  slowRequests: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  uptimeSeconds: number;
  memoryRssMb: number;
}

@Injectable()
export class ObservabilityService {
  private readonly logger = new Logger(ObservabilityService.name);
  private readonly startedAt = Date.now();
  private readonly slowThresholdMs = 1500;
  private readonly registry = new Registry();
  private readonly httpRequestsTotal: Counter<'method' | 'status'>;
  private readonly httpDurationSeconds: Histogram<'method' | 'status'>;
  private totalRequests = 0;
  private errorRequests = 0;
  private slowRequests = 0;
  private latenciesMs: number[] = [];

  constructor() {
    collectDefaultMetrics({ register: this.registry });
    this.httpRequestsTotal = new Counter({
      name: 'eduvia_http_requests_total',
      help: 'Total HTTP requests served by Eduvia Backend',
      labelNames: ['method', 'status'],
      registers: [this.registry],
    });
    this.httpDurationSeconds = new Histogram({
      name: 'eduvia_http_request_duration_seconds',
      help: 'HTTP request latency in seconds',
      labelNames: ['method', 'status'],
      registers: [this.registry],
    });
  }

  public recordRequest(params: {
    method: string;
    path: string;
    statusCode: number;
    durationMs: number;
    correlationId?: string;
  }): void {
    this.totalRequests += 1;
    if (params.statusCode >= 500) {
      this.errorRequests += 1;
    }
    const safeDuration = Math.max(0, params.durationMs);
    this.latenciesMs.push(safeDuration);
    if (this.latenciesMs.length > 1000) {
      this.latenciesMs = this.latenciesMs.slice(-1000);
    }

    const labels = {
      method: params.method,
      status: String(params.statusCode),
    };
    this.httpRequestsTotal.inc(labels);
    this.httpDurationSeconds.observe(labels, safeDuration / 1000);

    const isSseStreamRoute = params.path.includes('/messages/stream');
    if (safeDuration >= this.slowThresholdMs && !isSseStreamRoute) {
      this.slowRequests += 1;
      this.logger.warn(
        JSON.stringify({
          event: 'http_slow_request',
          method: params.method,
          path: params.path,
          statusCode: params.statusCode,
          durationMs: Math.round(safeDuration),
          correlationId: params.correlationId ?? null,
        }),
      );
    }
  }

  public async prometheusMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  public contentType(): string {
    return this.registry.contentType;
  }

  public snapshot(): ObservabilitySnapshot {
    const sorted = [...this.latenciesMs].sort((a, b) => a - b);
    const p50 = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
    const p95Idx = sorted.length
      ? Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)
      : 0;
    const p95 = sorted.length ? sorted[p95Idx] : 0;
    const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

    return {
      totalRequests: this.totalRequests,
      errorRequests: this.errorRequests,
      slowRequests: this.slowRequests,
      p50LatencyMs: Number(p50.toFixed(2)),
      p95LatencyMs: Number(p95.toFixed(2)),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      memoryRssMb: rssMb,
    };
  }
}
