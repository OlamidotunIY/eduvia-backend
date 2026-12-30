import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BullModule } from '@nestjs/bullmq';
import { AuthGuard, WsJwtGuard } from '@modules/shared';
import { OrgModule } from '../org/org.module';
import { ClassroomModule } from '../classroom/classroom.module';
import {
  IConversationRepository,
  IMessageRepository,
} from './domain';
import {
  ConversationMapper,
  MessageMapper,
  PrismaConversationRepository,
  PrismaMessageRepository,
} from './infrastructure/persistence';
import { MessagingEventProcessor } from './infrastructure/messaging';
import { CommandHandlers } from './application/commands';
import { QueryHandlers } from './application/queries';
import { ConversationsController } from './presentation/controllers';
import { CustomOffersController } from './presentation/controllers/custom-offers.controller';
import { ConversationsService } from './presentation/services';
import { ChatGateway } from './presentation/gateways/chat.gateway';

@Module({
  imports: [
    CqrsModule,
    OrgModule,
    ClassroomModule,
    BullModule.registerQueue({
      name: 'messaging-events',
    }),
  ],
  controllers: [ConversationsController, CustomOffersController],
  providers: [
    AuthGuard,
    WsJwtGuard,
    ChatGateway,
    ConversationsService,
    ...CommandHandlers,
    ...QueryHandlers,
    ConversationMapper,
    MessageMapper,
    {
      provide: IConversationRepository,
      useClass: PrismaConversationRepository,
    },
    {
      provide: IMessageRepository,
      useClass: PrismaMessageRepository,
    },
    MessagingEventProcessor,
  ],
  exports: [
    IConversationRepository,
    IMessageRepository,
    ConversationsService,
    ChatGateway,
  ],
})
export class MessagingModule {}
