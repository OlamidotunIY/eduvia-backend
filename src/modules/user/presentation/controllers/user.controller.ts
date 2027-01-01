import { Body, Controller, Get, Headers, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  AuthGuard,
  CorrelationId,
  CurrentUser,
  type CurrentUserPayload,
} from '@modules/shared';
import { CompleteUserOnboardingDto, RegisterStudentDto, UpdateTeacherProfileDto, UpdateUserDto } from '../dto';
import { UserService } from '../services';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @UseGuards(AuthGuard)
  @Get('me')
  async getMe(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.userService.getMe(currentUser.userId);
  }

  @UseGuards(AuthGuard)
  @Get('me/teacher-profile')
  async getMyTeacherProfile(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.userService.getMyTeacherProfile(currentUser.userId);
  }

  @UseGuards(AuthGuard)
  @Patch('me/teacher-profile')
  async updateMyTeacherProfile(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: UpdateTeacherProfileDto,
  ) {
    return this.userService.updateMyTeacherProfile(currentUser.userId, dto);
  }

  @UseGuards(AuthGuard)
  @Post('me/onboarding')
  async completeOnboarding(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CompleteUserOnboardingDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.userService.completeOnboarding(currentUser.userId, dto, correlationId);
  }

  @UseGuards(AuthGuard)
  @Patch('me')
  async updateMe(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: UpdateUserDto,
    @CorrelationId() correlationId: string,
  ) {
    return this.userService.updateProfile(currentUser.userId, dto, correlationId);
  }

  @UseGuards(AuthGuard)
  @Get('me/settings')
  async getMySettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Headers('x-push-token') pushTokenHeader?: string,
    @Query('pushToken') pushTokenQuery?: string,
  ) {
    const deviceToken = pushTokenHeader?.trim() || pushTokenQuery?.trim();
    return this.userService.getSettings(currentUser.userId, deviceToken);
  }

  @UseGuards(AuthGuard)
  @Patch('me/settings')
  async updateMySettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() body: Record<string, unknown>,
    @Headers('x-push-token') pushTokenHeader?: string,
    @Query('pushToken') pushTokenQuery?: string,
  ) {
    const deviceToken = pushTokenHeader?.trim() || pushTokenQuery?.trim();
    return this.userService.updateSettings(
      currentUser.userId,
      body,
      deviceToken,
    );
  }

  @UseGuards(AuthGuard)
  @Get('parents/students')
  async getParentStudents(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.userService.getParentStudents(currentUser.userId);
  }

  @UseGuards(AuthGuard)
  @Post('parents/students')
  async registerStudent(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: RegisterStudentDto,
  ) {
    return this.userService.registerStudent(currentUser.userId, dto);
  }
}
