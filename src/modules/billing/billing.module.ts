import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import {
  AuthGuard,
  IBillingQueryPort,
  OrganizationPermissionGuard,
} from '@modules/shared';
import { NotificationsModule } from '../notifications/notifications.module';

// Domain Ports & Repositories
import {
  IOrgBillingAccountRepository,
  ISubscriptionPlanRepository,
  IParentSubscriptionRepository,
  IBillingEventRepository,
  ISeatUsageRecordRepository,
  IOrgAiTokenBalanceRepository,
  IPaymentGatewayPort,
} from './domain';

// Infrastructure Persistence
import {
  OrgBillingAccountMapper,
  PlanDiscountMapper,
  SubscriptionPlanMapper,
  ParentSubscriptionMapper,
  BillingEventMapper,
  SeatUsageRecordMapper,
  PrismaOrgBillingAccountRepository,
  PrismaSubscriptionPlanRepository,
  PrismaParentSubscriptionRepository,
  PrismaBillingEventRepository,
  PrismaSeatUsageRecordRepository,
  PrismaOrgAiTokenBalanceRepository,
} from './infrastructure/persistence';

// Infrastructure Services & Adapters
import {
  StripePaymentAdapter,
  BillingQueryAdapter,
  LedgerService,
} from './infrastructure/services';

// Infrastructure Messaging
import {
  BillingDunningScheduler,
  BillingEventProcessor,
} from './infrastructure/messaging';

// Application CQRS
import { COMMAND_HANDLERS } from './application/commands';
import { QUERY_HANDLERS } from './application/queries';

// Presentation
import {
  OrgBillingController,
  OrgPayoutsController,
  ParentInvitationsController,
  PaymentMethodsController,
  SubscriptionsController,
  WebhooksController,
} from './presentation/controllers';
import {
  BillingService,
  OrgPayoutsService,
  ParentInvitationsService,
  StripeWebhookService,
} from './presentation/services';

@Module({
  imports: [
    CqrsModule,
    ConfigModule,
    NotificationsModule,
    BullModule.registerQueue({
      name: 'billing-events',
    }),
  ],
  controllers: [
    OrgBillingController,
    OrgPayoutsController,
    ParentInvitationsController,
    PaymentMethodsController,
    SubscriptionsController,
    WebhooksController,
  ],
  providers: [
    AuthGuard,
    OrganizationPermissionGuard,
    // Presentation Service
    BillingService,
    OrgPayoutsService,
    ParentInvitationsService,
    StripeWebhookService,
    LedgerService,

    // CQRS Handlers
    ...COMMAND_HANDLERS,
    ...QUERY_HANDLERS,

    // Mappers
    OrgBillingAccountMapper,
    PlanDiscountMapper,
    SubscriptionPlanMapper,
    ParentSubscriptionMapper,
    BillingEventMapper,
    SeatUsageRecordMapper,

    // Repositories
    {
      provide: IOrgBillingAccountRepository,
      useClass: PrismaOrgBillingAccountRepository,
    },
    {
      provide: ISubscriptionPlanRepository,
      useClass: PrismaSubscriptionPlanRepository,
    },
    {
      provide: IParentSubscriptionRepository,
      useClass: PrismaParentSubscriptionRepository,
    },
    {
      provide: IBillingEventRepository,
      useClass: PrismaBillingEventRepository,
    },
    {
      provide: ISeatUsageRecordRepository,
      useClass: PrismaSeatUsageRecordRepository,
    },
    {
      provide: IOrgAiTokenBalanceRepository,
      useClass: PrismaOrgAiTokenBalanceRepository,
    },

    // External Services & Ports
    {
      provide: IPaymentGatewayPort,
      useClass: StripePaymentAdapter,
    },
    {
      provide: IBillingQueryPort,
      useClass: BillingQueryAdapter,
    },
    StripePaymentAdapter,
    BillingQueryAdapter,

    // Messaging & Schedulers
    BillingEventProcessor,
    BillingDunningScheduler,
  ],
  exports: [
    IBillingQueryPort,
    IOrgBillingAccountRepository,
    IOrgAiTokenBalanceRepository,
    ISubscriptionPlanRepository,
    IParentSubscriptionRepository,
    BillingService,
  ],
})
export class BillingModule {}