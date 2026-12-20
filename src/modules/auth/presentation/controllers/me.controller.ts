import {
  Controller,
  Delete,
  Get,
  Headers,
  Ip,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from '../services';
import {
  AuthGuard,
  CorrelationId,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';

@UseGuards(AuthGuard)
@Controller('')
export class MeController {
  constructor(private readonly auth: AuthService) {}

  @Get('me')
  async getMe(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.auth.getCurrentUserBootstrap(currentUser.userId);
  }

  @Get('auth/sessions')
  async listSessions(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent: string | undefined,
    @Headers('x-device-id') deviceId: string | undefined,
    @Headers('x-device-name') deviceName: string | undefined,
  ) {
    return this.auth.listSessions(currentUser.userId, currentUser.sessionId, {
      ipAddress,
      userAgent,
      deviceId,
      deviceName,
    });
  }

  @Delete('auth/sessions/:sessionId')
  async revokeSession(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param('sessionId') sessionId: string,
  ) {
    return this.auth.revokeSession(currentUser.userId, sessionId);
  }

  @Post('logout')
  async logout(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.logout(
      { sessionId: currentUser.sessionId, jti: currentUser.jti },
      correlationId,
    );
  }
}
