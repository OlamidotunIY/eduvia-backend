import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  BadRequestError,
  BusinessRuleViolationError,
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../../domain';

type CorrelatedRequest = Request & { correlationId?: string };

/**
 * The application-wide HTTP error boundary. It preserves public API responses
 * while emitting a structured, secret-safe record for every failed request.
 */
@Catch()
export class StructuredExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(StructuredExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<CorrelatedRequest>();
    const response = context.getResponse<Response>();
    const { statusCode, body } = this.toHttpResponse(exception);
    const exceptionName = this.exceptionName(exception);
    const reason = this.exceptionMessage(exception, body);
    const severity =
      statusCode >= HttpStatus.INTERNAL_SERVER_ERROR ? 'error' : 'warn';

    const logRecord = JSON.stringify({
      event: 'http.request.failed',
      severity,
      statusCode,
      method: request.method,
      path: request.path,
      correlationId: this.correlationId(request),
      exception: {
        name: exceptionName,
        code: this.exceptionCode(exception),
        message: reason,
      },
    });
    const summary = `[HTTP ${statusCode}] ${request.method} ${request.path} - ${exceptionName}: ${reason}`;

    if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${summary} | ${logRecord}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(`${summary} | ${logRecord}`);
    }

    response.status(statusCode).json(body);
  }

  private toHttpResponse(exception: unknown): {
    statusCode: number;
    body: unknown;
  } {
    if (exception instanceof DomainError) {
      const statusCode = this.domainStatus(exception);
      return {
        statusCode,
        body: {
          success: false,
          error: {
            code: exception.code,
            message: exception.message,
            ...(exception.details !== undefined && { details: exception.details }),
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const responseBody =
        typeof (exception as { getResponse?: unknown }).getResponse === 'function'
          ? exception.getResponse()
          : {
              statusCode: exception.getStatus(),
              message: exception.message,
            };
      return {
        statusCode: exception.getStatus(),
        body: responseBody,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      },
    };
  }

  private domainStatus(error: DomainError): number {
    if (error instanceof UnauthorizedError) return HttpStatus.UNAUTHORIZED;
    if (error instanceof ConflictError) return HttpStatus.CONFLICT;
    if (error instanceof NotFoundError) return HttpStatus.NOT_FOUND;
    if (error instanceof BadRequestError) return HttpStatus.BAD_REQUEST;
    if (error instanceof BusinessRuleViolationError) {
      return HttpStatus.UNPROCESSABLE_ENTITY;
    }
    if (error instanceof ForbiddenError) return HttpStatus.FORBIDDEN;
    return HttpStatus.BAD_REQUEST;
  }

  private correlationId(request: CorrelatedRequest): string | undefined {
    const header = request.headers['x-correlation-id'];
    return request.correlationId ?? (Array.isArray(header) ? header[0] : header);
  }

  private exceptionName(exception: unknown): string {
    if (exception instanceof Error) {
      return exception.name && exception.name !== 'Error'
        ? exception.name
        : exception.constructor?.name || 'Error';
    }
    return 'UnknownException';
  }

  private exceptionCode(exception: unknown): string | undefined {
    return exception instanceof DomainError ? exception.code : undefined;
  }

  private exceptionMessage(exception: unknown, body?: unknown): string {
    if (Array.isArray(body) && body.length > 0) {
      return body.join('; ');
    }
    if (body && typeof body === 'object') {
      const record = body as Record<string, unknown>;
      if (Array.isArray(record['message']) && record['message'].length > 0) {
        return record['message'].join('; ');
      }
      if (typeof record['message'] === 'string' && record['message'].length > 0) {
        return record['message'];
      }
      const nestedError = record['error'];
      if (nestedError && typeof nestedError === 'object') {
        const nestedMessage = (nestedError as Record<string, unknown>)['message'];
        if (typeof nestedMessage === 'string' && nestedMessage.length > 0) {
          return nestedMessage;
        }
      }
    }
    return exception instanceof Error ? exception.message : 'Unknown exception';
  }
}
