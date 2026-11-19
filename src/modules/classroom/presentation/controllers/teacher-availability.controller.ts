import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  CurrentOrganizationAuthorization,
  CurrentUser,
  hasOrgWideAcademicManagement,
  OrganizationPermissionGuard,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import { TeacherAvailabilityService } from '../services/teacher-availability.service';
import {
  SetTeacherAvailabilityDto,
  AddAvailabilityExceptionDto,
} from '../dto';
import { OrganizationPermission } from '../../../org/domain';

@Controller('teachers/:teacherId')
@UseGuards(AuthGuard, OrganizationPermissionGuard)
export class TeacherAvailabilityController {
  constructor(
    private readonly availabilityService: TeacherAvailabilityService,
  ) {}

  private assertAvailabilityAccess(
    teacherId: string,
    user: CurrentUserPayload,
    auth?: OrganizationAuthorizationDTO,
  ): void {
    if (
      user.userId !== teacherId &&
      !hasOrgWideAcademicManagement(auth)
    ) {
      throw new ForbiddenException(
        'You can only manage your own teacher availability',
      );
    }
  }

  @Get('availability')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async getAvailability(
    @Param('teacherId') teacherId: string,
    @Headers('x-organization-id') orgId: string,
  ) {
    return this.availabilityService.getAvailability(orgId, teacherId);
  }

  @Put('availability')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async setAvailability(
    @Param('teacherId') teacherId: string,
    @Headers('x-organization-id') orgId: string,
    @Body() dto: SetTeacherAvailabilityDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    this.assertAvailabilityAccess(teacherId, user, auth);
    return this.availabilityService.setAvailability(orgId, teacherId, dto);
  }

  @Post('availability/exceptions')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async addException(
    @Param('teacherId') teacherId: string,
    @Headers('x-organization-id') orgId: string,
    @Body() dto: AddAvailabilityExceptionDto,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    this.assertAvailabilityAccess(teacherId, user, auth);
    return this.availabilityService.addException(orgId, teacherId, dto);
  }

  @Delete('availability/exceptions/:id')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async removeException(
    @Param('teacherId') teacherId: string,
    @Param('id') exceptionId: string,
    @Headers('x-organization-id') orgId: string,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    this.assertAvailabilityAccess(teacherId, user, auth);
    return this.availabilityService.removeException(
      orgId,
      teacherId,
      exceptionId,
    );
  }

  @Get('available-slots')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async getAvailableSlots(
    @Param('teacherId') teacherId: string,
    @Headers('x-organization-id') orgId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('durationMins') durationMins?: string,
  ) {
    return this.availabilityService.getAvailableSlots(
      orgId,
      teacherId,
      new Date(startDate),
      new Date(endDate),
      durationMins ? parseInt(durationMins, 10) : 60,
    );
  }
}
