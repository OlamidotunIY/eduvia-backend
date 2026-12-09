import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { ObservabilityService } from './observability.service';

@Injectable()
export class ObservabilityInterceptor implements NestInterceptor {
  constructor(private readonly observability: ObservabilityService) {}

  public intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<any> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const startedAt = performance.now();

    return next.handle().pipe(
      tap({
        next: () => {
          this.observability.recordRequest({
            method: req?.method ?? 'UNKNOWN',
            path: req?.originalUrl ?? req?.url ?? '/',
            statusCode: res?.statusCode ?? 200,
            durationMs: performance.now() - startedAt,
            correlationId: req?.headers?.['x-correlation-id'],
          });
        },
        error: (err: any) => {
          const status = typeof err?.getStatus === 'function' ? err.getStatus() : 500;
          this.observability.recordRequest({
            method: req?.method ?? 'UNKNOWN',
            path: req?.originalUrl ?? req?.url ?? '/',
            statusCode: status,
            durationMs: performance.now() - startedAt,
            correlationId: req?.headers?.['x-correlation-id'],
          });
        },
      }),
    );
  }
}
