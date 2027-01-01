import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BullModule } from '@nestjs/bullmq';
import { AuthGuard, INotificationsQueryPort, WsJwtGuard } from '@modules/shared';
import { OrgModule } from '../org/org.module';
import { UserModule } from '@modules/user';

// Domain Ports & Repositories
import {
  INotificationRepository,
  IDeviceTokenRepository,
  IPushNotificationPort,
  IEmailNotificationPort,
} from './domain';

// Infrastructure Persistence
import {
  NotificationMapper,
  DeviceTokenMapper,
  PrismaNotificationRepository,
  PrismaDeviceTokenRepository,
} from './infrastructure/persistence';

// Infrastructure Services & Adapters
import {
  NotificationQueryAdapter,
  FcmPushAdapter,
  EmailNotificationAdapter,
} from './infrastructure/services';

// Infrastructure Messaging
import {
  NotificationCleanupScheduler,
  NotificationEventProcessor,
  LessonReminderScheduler,
} from './infrastructure/messaging';

// Application CQRS
import { CommandHandlers } from './application/commands';
import { QueryHandlers } from './application/queries';

// Presentation
import { NotificationsController } from './presentation/controllers';
import { NotificationsService } from './presentation/services';
import { NotificationsGateway } from './presentation/gateways/notifications.gateway';

@Module({
  imports: [
    CqrsModule,
    OrgModule,
    UserModule,
    BullModule.registerQueue({
      name: 'notification-events',
    }),
  ],
  controllers: [NotificationsController],
  providers: [
    AuthGuard,
    WsJwtGuard,
    NotificationsGateway,

    // Presentation Services
    NotificationsService,

    // CQRS Handlers
    ...CommandHandlers,
    ...QueryHandlers,

    // Mappers
    NotificationMapper,
    DeviceTokenMapper,

    // Repositories
    {
      provide: INotificationRepository,
      useClass: PrismaNotificationRepository,
    },
    {
      provide: IDeviceTokenRepository,
      useClass: PrismaDeviceTokenRepository,
    },

    // External Ports & Adapters
    {
      provide: IPushNotificationPort,
      useClass: FcmPushAdapter,
    },
    {
      provide: IEmailNotificationPort,
      useClass: EmailNotificationAdapter,
    },
    {
      provide: INotificationsQueryPort,
      useClass: NotificationQueryAdapter,
    },

    // Messaging Processors & Schedulers
    NotificationEventProcessor,
    NotificationCleanupScheduler,
    LessonReminderScheduler,
  ],
  exports: [
    INotificationsQueryPort,
    INotificationRepository,
    IEmailNotificationPort,
    NotificationsGateway,
  ],
})
export class NotificationsModule {}
