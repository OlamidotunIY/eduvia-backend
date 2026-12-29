import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BullModule } from '@nestjs/bullmq';
import {
  AuthGuard,
  IClassroomQueryPort,
  OrganizationPermissionGuard,
  WsJwtGuard,
} from '@modules/shared';
import { OrgModule } from '../org/org.module';
import { UserModule } from '../user/user.module';
import {
  CreateClassroomHandler,
  PauseClassroomHandler,
  CloseClassroomHandler,
  DeleteClassroomHandler,
  UpdateClassroomHandler,
  EnrollStudentHandler,
  RemoveStudentHandler,
  ScheduleLessonHandler,
  RescheduleLessonHandler,
  StartLessonHandler,
  CompleteLessonHandler,
  CancelLessonHandler,
  MarkStudentNoShowHandler,
  MarkTeacherNoShowHandler,
  AssignCoverTeacherHandler,
  SetTeacherAvailabilityHandler,
  AddAvailabilityExceptionHandler,
  RemoveAvailabilityExceptionHandler,
  ReopenClassroomHandler,
  ReconcileLessonLifecycleHandler,
  SyncLessonEventHandler,
} from './application/commands';
import {
  GetClassroomByIdHandler,
  ListClassroomsHandler,
  GetLessonByIdHandler,
  ListLessonsHandler,
  ListClassroomLessonsHandler,
  GetTeacherAvailabilityHandler,
  GetAvailableSlotsHandler,
  GetClassroomStudentsHandler,
  ListClassroomLearnerCandidatesHandler,
} from './application/queries';
import {
  ClassroomMapper,
  StudentEnrollmentMapper,
  LessonMapper,
  TeacherAvailabilityMapper,
} from './infrastructure/persistence/mappers';
import {
  IClassroomRepository,
  ILessonRepository,
  IStudentEnrollmentRepository,
  ITeacherAvailabilityRepository,
} from './domain/repository';
import {
  PrismaClassroomRepository,
  PrismaStudentEnrollmentRepository,
  PrismaLessonRepository,
  PrismaTeacherAvailabilityRepository,
} from './infrastructure/persistence/repository';
import { ClassroomEventProcessor } from './infrastructure/messaging/listeners';
import { ClassroomQueryAdapter } from './infrastructure/services/classroom-query.adapter';
import { LessonArchiveScheduler } from './infrastructure/messaging/scheduler/lesson-archive.scheduler';
import { LessonLifecycleScheduler } from './infrastructure/messaging/scheduler/lesson-lifecycle.scheduler';
import { ClassroomMaterializerScheduler } from './infrastructure/messaging/scheduler/classroom-materializer.scheduler';
import { ClassroomLessonMaterializer } from './application/services/classroom-lesson-materializer.service';
import {
  ClassroomController,
  TeacherAvailabilityController,
} from './presentation/controllers';
import { LessonGateway } from './presentation/gateways/lesson.gateway';
import {
  ClassroomService,
  TeacherAvailabilityService,
} from './presentation/services';
import {
  ZoomAdapter,
  GoogleMeetAdapter,
  VideoProviderFactory,
} from './infrastructure/video';

const commandHandlers = [
  CreateClassroomHandler,
  PauseClassroomHandler,
  CloseClassroomHandler,
  DeleteClassroomHandler,
  UpdateClassroomHandler,
  EnrollStudentHandler,
  RemoveStudentHandler,
  ScheduleLessonHandler,
  RescheduleLessonHandler,
  StartLessonHandler,
  CompleteLessonHandler,
  CancelLessonHandler,
  MarkStudentNoShowHandler,
  MarkTeacherNoShowHandler,
  AssignCoverTeacherHandler,
  SetTeacherAvailabilityHandler,
  AddAvailabilityExceptionHandler,
  RemoveAvailabilityExceptionHandler,
  ReopenClassroomHandler,
  ReconcileLessonLifecycleHandler,
  SyncLessonEventHandler,
];

const queryHandlers = [
  GetClassroomByIdHandler,
  ListClassroomsHandler,
  GetLessonByIdHandler,
  ListLessonsHandler,
  ListClassroomLessonsHandler,
  GetTeacherAvailabilityHandler,
  GetAvailableSlotsHandler,
  GetClassroomStudentsHandler,
  ListClassroomLearnerCandidatesHandler,
];

const mappers = [
  ClassroomMapper,
  StudentEnrollmentMapper,
  LessonMapper,
  TeacherAvailabilityMapper,
];

const repositories = [
  { provide: IClassroomRepository, useClass: PrismaClassroomRepository },
  {
    provide: IStudentEnrollmentRepository,
    useClass: PrismaStudentEnrollmentRepository,
  },
  { provide: ILessonRepository, useClass: PrismaLessonRepository },
  {
    provide: ITeacherAvailabilityRepository,
    useClass: PrismaTeacherAvailabilityRepository,
  },
];

@Module({
  imports: [
    CqrsModule,
    OrgModule,
    UserModule,
    BullModule.registerQueue({
      name: 'classroom-events',
    }),
  ],
  controllers: [ClassroomController, TeacherAvailabilityController],
  providers: [
    AuthGuard,
    WsJwtGuard,
    OrganizationPermissionGuard,
    LessonGateway,
    ClassroomService,
    TeacherAvailabilityService,
    ...commandHandlers,
    ...queryHandlers,
    ...mappers,
    ...repositories,
    ClassroomEventProcessor,
    ClassroomLessonMaterializer,
    ClassroomMaterializerScheduler,
    LessonArchiveScheduler,
    LessonLifecycleScheduler,
    ZoomAdapter,
    GoogleMeetAdapter,
    VideoProviderFactory,
    {
      provide: IClassroomQueryPort,
      useClass: ClassroomQueryAdapter,
    },
  ],
  exports: [
    IClassroomRepository,
    ILessonRepository,
    IStudentEnrollmentRepository,
    ITeacherAvailabilityRepository,
    IClassroomQueryPort,
    ClassroomService,
    TeacherAvailabilityService,
    ClassroomLessonMaterializer,
    VideoProviderFactory,
    LessonGateway,
  ],
})
export class ClassroomModule {}
