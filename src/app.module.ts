import * as dotenv from 'dotenv';
dotenv.config();
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import {
  BullMqModule,
  ElasticsearchModule,
  ObservabilityInterceptor,
  ObservabilityService,
  OutboxModule,
  PrismaModule,
  RedisModule,
} from '@modules/shared';
import { UserModule } from '@modules/user';
import { AuthModule } from '@modules/auth';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CorrelationIdInterceptor, RateLimitGuard } from '@modules/shared';
import { OrgModule } from './modules/org/org.module';
import { ClassroomModule } from './modules/classroom/classroom.module';
import { BoardModule } from './modules/board/board.module';
import { AssessmentModule } from './modules/assessment/assessment.module';
import { CurriculumModule } from './modules/curriculum/curriculum.module';
import { ProgressModule } from './modules/progress/progress.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { BillingModule } from './modules/billing/billing.module';
import { PlatformAdminModule } from './modules/platform-admin/platform-admin.module';
import { AiModule } from './modules/ai/ai.module';
import { StorageModule } from './modules/storage/storage.module';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
      }),
      global: true,
    }),
    BullMqModule,
    PrismaModule,
    RedisModule,
    OutboxModule,
    ElasticsearchModule,
    UserModule,
    AuthModule,
    OrgModule,
    ClassroomModule,
    BoardModule,
    AssessmentModule,
    CurriculumModule,
    ProgressModule,
    NotificationsModule,
    MessagingModule,
    BillingModule,
    PlatformAdminModule,
    AiModule,
    StorageModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    ObservabilityService,
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_INTERCEPTOR, useClass: CorrelationIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: ObservabilityInterceptor },
  ],
})
export class AppModule {}
