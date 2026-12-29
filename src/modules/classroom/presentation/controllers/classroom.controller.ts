import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  CorrelationId,
  CurrentOrganizationAuthorization,
  CurrentUser,
  hasOrgWideAcademicManagement,
  OrganizationPermissionGuard,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import { ClassroomService } from '../services/classroom.service';
import {
  CreateClassroomDto,
  UpdateClassroomDto,
  AddStudentDto,
  ScheduleLessonDto,
  RescheduleLessonDto,
  CancelLessonDto,
  AssignCoverTeacherDto,
} from '../dto';
import { LessonStatus } from '../../domain';
import { OrganizationPermission } from '../../../org/domain';

@Controller('organizations/:organizationId')
@UseGuards(AuthGuard, OrganizationPermissionGuard)
export class ClassroomController {
  constructor(private readonly classroomService: ClassroomService) {}

  private ownershipActor(
    user: CurrentUserPayload,
    auth?: OrganizationAuthorizationDTO,
  ) {
    return {
      actorUserId: user.userId,
      enforceTeacherOwnership: !hasOrgWideAcademicManagement(auth),
    };
  }

  @Post('classrooms')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_CREATE)
  async createClassroom(
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateClassroomDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.createClassroom(
      organizationId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Get('classrooms')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_READ)
  async listClassrooms(
    @Param('organizationId') organizationId: string,
    @Query('teacherId') teacherId?: string,
    @CurrentUser() currentUser?: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    const canViewAllOrgClassrooms = hasOrgWideAcademicManagement(auth);
    const effectiveTeacherId = canViewAllOrgClassrooms
      ? teacherId
      : (currentUser?.userId ?? teacherId);
    return this.classroomService.listClassrooms(
      organizationId,
      effectiveTeacherId,
    );
  }

  @Get('classrooms/:classroomId')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_READ)
  async getClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
  ) {
    return this.classroomService.getClassroom(organizationId, classroomId);
  }

  @Get('classrooms/:classroomId/students')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_READ)
  async getClassroomStudents(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
  ) {
    return this.classroomService.getClassroomStudents(
      organizationId,
      classroomId,
    );
  }

  @Get('classrooms/:classroomId/learner-candidates')
  @RequireOrganizationPermissions(
    OrganizationPermission.CLASSROOMS_MANAGE_STUDENTS,
  )
  async listLearnerCandidates(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
  ) {
    return this.classroomService.listLearnerCandidates(
      organizationId,
      classroomId,
    );
  }

  @Get('classrooms/:classroomId/lessons')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async listClassroomLessons(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.classroomService.listClassroomLessons(
      organizationId,
      classroomId,
      fromDate,
      toDate,
    );
  }

  @Patch('classrooms/:classroomId')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_UPDATE)
  async updateClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @Body() dto: UpdateClassroomDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.updateClassroom(
      organizationId,
      classroomId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('classrooms/:classroomId/pause')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_UPDATE)
  async pauseClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.pauseClassroom(
      organizationId,
      classroomId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('classrooms/:classroomId/close')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_UPDATE)
  async closeClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.closeClassroom(
      organizationId,
      classroomId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Delete('classrooms/:classroomId')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_UPDATE)
  async deleteClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.deleteClassroom(
      organizationId,
      classroomId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('classrooms/:classroomId/reopen')
  @RequireOrganizationPermissions(OrganizationPermission.CLASSROOMS_UPDATE)
  async reopenClassroom(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.reopenClassroom(
      organizationId,
      classroomId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('classrooms/:classroomId/students')
  @RequireOrganizationPermissions(
    OrganizationPermission.CLASSROOMS_MANAGE_STUDENTS,
  )
  async addStudent(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @Body() dto: AddStudentDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.enrollStudent(
      organizationId,
      classroomId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Delete('classrooms/:classroomId/students/:studentId')
  @RequireOrganizationPermissions(
    OrganizationPermission.CLASSROOMS_MANAGE_STUDENTS,
  )
  async removeStudent(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @Param('studentId') studentId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.removeStudent(
      organizationId,
      classroomId,
      studentId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('classrooms/:classroomId/schedule-lesson')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_SCHEDULE)
  async scheduleLesson(
    @Param('organizationId') organizationId: string,
    @Param('classroomId') classroomId: string,
    @Body() dto: ScheduleLessonDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.scheduleLesson(
      organizationId,
      classroomId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Get('lessons')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async listLessons(
    @Param('organizationId') organizationId: string,
    @Query('status') status?: LessonStatus,
    @Query('teacherId') teacherId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @CurrentUser() currentUser?: CurrentUserPayload,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    const canViewAllOrgLessons = hasOrgWideAcademicManagement(auth);
    const effectiveTeacherId = canViewAllOrgLessons
      ? teacherId
      : (currentUser?.userId ?? teacherId);
    return this.classroomService.listLessons(organizationId, {
      status,
      teacherId: effectiveTeacherId,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Get('lessons/:lessonId')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_READ)
  async getLesson(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
  ) {
    return this.classroomService.getLesson(organizationId, lessonId);
  }

  @Patch('lessons/:lessonId/reschedule')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async rescheduleLesson(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @Body() dto: RescheduleLessonDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.rescheduleLesson(
      organizationId,
      lessonId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/start')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async startLesson(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.startLesson(
      organizationId,
      lessonId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/complete')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async completeLesson(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.completeLesson(
      organizationId,
      lessonId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/cancel')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async cancelLesson(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @Body() dto: CancelLessonDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.cancelLesson(
      organizationId,
      lessonId,
      dto,
      currentUser.userId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/student-no-show')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async markStudentNoShow(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.markStudentNoShow(
      organizationId,
      lessonId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/teacher-no-show')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async markTeacherNoShow(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.markTeacherNoShow(
      organizationId,
      lessonId,
      currentUser.userId,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }

  @Post('lessons/:lessonId/cover-teacher')
  @RequireOrganizationPermissions(OrganizationPermission.LESSONS_MANAGE)
  async assignCoverTeacher(
    @Param('organizationId') organizationId: string,
    @Param('lessonId') lessonId: string,
    @Body() dto: AssignCoverTeacherDto,
    @CurrentUser() currentUser: CurrentUserPayload,
    @CorrelationId() correlationId: string,
    @CurrentOrganizationAuthorization() auth?: OrganizationAuthorizationDTO,
  ) {
    return this.classroomService.assignCoverTeacher(
      organizationId,
      lessonId,
      dto,
      correlationId,
      this.ownershipActor(currentUser, auth),
    );
  }
}
