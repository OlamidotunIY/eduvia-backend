const noopDecorator = (target, key, descriptor) => descriptor || target;

class Logger {
  log() {}
  error() {}
  warn() {}
  debug() {}
  verbose() {}
}

class HttpException extends Error {
  constructor(message, status) {
    super(typeof message === 'string' ? message : JSON.stringify(message));
    this.name = new.target.name;
    this.status = status;
    this.response =
      typeof message === 'object' && message !== null
        ? message
        : { statusCode: status, message };
  }
  getStatus() {
    return this.status;
  }
  getResponse() {
    return this.response;
  }
}

class ForbiddenException extends HttpException {
  constructor(message = 'Forbidden') {
    super(message, 403);
  }
}

class UnauthorizedException extends HttpException {
  constructor(message = 'Unauthorized') {
    super(message, 401);
  }
}

class NotFoundException extends HttpException {
  constructor(message = 'Not Found') {
    super(message, 404);
  }
}

class BadRequestException extends HttpException {
  constructor(message = 'Bad Request') {
    super(message, 400);
  }
}

class ConflictException extends HttpException {
  constructor(message = 'Conflict') {
    super(message, 409);
  }
}

module.exports = {
  Injectable: () => noopDecorator,
  Optional: () => () => {},
  Inject: () => () => {},
  Module: () => noopDecorator,
  Global: () => noopDecorator,
  Controller: () => noopDecorator,
  Get: () => noopDecorator,
  Post: () => noopDecorator,
  Patch: () => noopDecorator,
  Put: () => noopDecorator,
  Delete: () => noopDecorator,
  Query: () => () => {},
  Param: () => () => {},
  Body: () => () => {},
  Headers: () => () => {},
  UseGuards: () => noopDecorator,
  UseFilters: () => noopDecorator,
  UsePipes: () => noopDecorator,
  UseInterceptors: () => noopDecorator,
  Catch: () => noopDecorator,
  SetMetadata: () => noopDecorator,
  createParamDecorator: () => () => () => {},
  forwardRef: (fn) => (typeof fn === 'function' ? fn() : undefined),
  HttpStatus: {
    OK: 200,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    TOO_MANY_REQUESTS: 429,
  },
  HttpException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
};
