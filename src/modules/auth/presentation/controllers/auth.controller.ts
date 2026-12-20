import { Body, Controller, Get, Headers, Ip, Param, Post, Query, Res } from '@nestjs/common';
import { CorrelationId } from '@modules/shared';
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  ChangePasswordDto,
  GoogleAuthorizationDto,
  GoogleNativeAuthDto,
  GoogleTokenExchangeDto,
  LoginDto,
  RefreshTokenDto,
  RequestPasswordResetDto,
  RegisterEmailDto,
  ResendOtpDto,
  VerifyOtpDto,
} from '../dto';
import { AuthService } from '../services';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register/email')
  @ApiOperation({ summary: 'Start email and password registration' })
  async registerEmail(
    @Body() dto: RegisterEmailDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.registerEmail(dto, correlationId);
  }

  @Get('registrations/:registrationRequestId')
  @ApiOperation({
    summary: 'Read the asynchronous registration hand-off status',
    description:
      'Use the opaque registration request id returned by email registration or the Google sign-up callback. The response exposes no user profile or credential data.',
  })
  async getRegistrationStatus(
    @Param('registrationRequestId') registrationRequestId: string,
    @Query('continuation') registrationContinuation: string | undefined,
  ) {
    return this.auth.getRegistrationStatus(
      registrationRequestId,
      registrationContinuation ?? '',
    );
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Headers('x-device-id') deviceId: string | undefined,
    @Headers('x-device-name') deviceName: string | undefined,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.login(
      dto,
      ip,
      userAgent,
      correlationId,
      deviceId,
      deviceName,
    );
  }

  @Get('google/config')
  @ApiOperation({
    summary: 'Public Google Sign-In client configuration for web/One Tap',
  })
  getGoogleConfig() {
    return {
      clientId: process.env['GOOGLE_OAUTH_CLIENT_ID'] ?? null,
    };
  }

  @Get('google')
  @ApiOperation({
    summary: 'Start Google sign-in or sign-up',
    description:
      'Redirects to Google using authorization code flow with PKCE. Role selection happens during Eduvia onboarding.',
  })
  @ApiQuery({ name: 'intent', required: false, enum: ['login', 'signup'] })
  @ApiQuery({ name: 'returnPath', required: false, example: '/auth/oauth/callback' })
  @ApiResponse({ status: 302, description: 'Redirect to Google' })
  async beginGoogle(
    @Query() dto: GoogleAuthorizationDto,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.auth.beginGoogle(dto);
    response.redirect(result.authorizationUrl);
  }

  @Get('google/callback')
  @ApiOperation({
    summary: 'Google OAuth callback',
    description:
      'Google redirects here. The endpoint redirects the browser to the frontend with a short-lived one-time OAuth handoff code.',
  })
  @ApiQuery({ name: 'code', required: true })
  @ApiQuery({ name: 'state', required: true })
  @ApiResponse({ status: 302, description: 'Redirect to the configured frontend callback page' })
  async completeGoogle(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Res() response: Response,
  ): Promise<void> {
    const result = await this.auth.completeGoogle(code, state, ip, userAgent);
    response.redirect(result.redirectUrl);
  }

  @Post('google/exchange')
  @ApiOperation({
    summary: 'Exchange a one-time Google OAuth handoff code for Eduvia tokens',
  })
  @ApiResponse({ status: 201, description: 'Eduvia access and refresh tokens' })
  async exchangeGoogle(@Body() dto: GoogleTokenExchangeDto) {
    return this.auth.exchangeGoogle(dto);
  }

  @Post('google/native')
  @ApiOperation({
    summary: 'Authenticate with a native Google ID token (mobile)',
  })
  @ApiResponse({
    status: 201,
    description: 'Eduvia access and refresh tokens or pending registration handoff',
  })
  async authenticateGoogleNative(
    @Body() dto: GoogleNativeAuthDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Headers('x-device-id') deviceId: string | undefined,
    @Headers('x-device-name') deviceName: string | undefined,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.authenticateGoogleNative(
      dto,
      ip,
      userAgent,
      correlationId,
      deviceId,
      deviceName,
    );
  }

  @Post('refresh')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Headers('x-device-id') deviceId: string | undefined,
    @Headers('x-device-name') deviceName: string | undefined,
  ) {
    return this.auth.refresh(dto, ip, userAgent, deviceId, deviceName);
  }

  @Post('verify-otp')
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent: string,
    @Headers('x-device-id') deviceId: string | undefined,
    @Headers('x-device-name') deviceName: string | undefined,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.verifyOtp(
      dto,
      ip,
      userAgent,
      correlationId,
      deviceId,
      deviceName,
    );
  }

  @Post('resend-otp')
  async resendOtp(
    @Body() dto: ResendOtpDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.resendOtp(dto, correlationId);
  }

  @Post('request-password-reset')
  async requestPasswordReset(
    @Body() dto: RequestPasswordResetDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.auth.requestPasswordReset(dto, correlationId);
  }

  @Post('change-password')
  async changePassword(@Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(dto);
  }
}
