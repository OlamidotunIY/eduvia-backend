import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import {
  AiQuotaGuard,
  AuthGuard,
  IAiQueryPort,
  OrganizationPermissionGuard,
} from '@modules/shared';
import { OrgModule } from '../org/org.module';
import { BillingModule } from '../billing/billing.module';
import { PlatformAdminModule } from '../platform-admin/platform-admin.module';
import { ClassroomModule } from '../classroom/classroom.module';
import { BoardModule } from '../board/board.module';
import { AssessmentModule } from '../assessment/assessment.module';
import { UserModule } from '../user/user.module';
import { ProgressModule } from '../progress/progress.module';
import { MessagingModule } from '../messaging/messaging.module';

// Domain Repositories & Ports
import {
  IAiJobRepository,
  IAiPromptTemplateRepository,
  IAiConversationRepository,
  IAiTeacherPreferenceRepository,
  IAiAuditLogRepository,
  IAiActionProposalRepository,
  IAiActionExecutionRepository,
  IAiTeacherDelegationPolicyRepository,
  IAiKnowledgeDocumentRepository,
  IAiProviderPort,
  IAiProviderFactory,
} from './domain';

// Infrastructure Persistence
import {
  AiJobMapper,
  AiPromptTemplateMapper,
  AiConversationMapper,
  AiTeacherPreferenceMapper,
  AiAuditLogMapper,
  AiActionProposalMapper,
  AiActionExecutionMapper,
  AiTeacherDelegationPolicyMapper,
  AiKnowledgeDocumentMapper,
  PrismaAiJobRepository,
  PrismaAiPromptTemplateRepository,
  PrismaAiConversationRepository,
  PrismaAiTeacherPreferenceRepository,
  PrismaAiAuditLogRepository,
  PrismaAiActionProposalRepository,
  PrismaAiActionExecutionRepository,
  PrismaAiTeacherDelegationPolicyRepository,
  PrismaAiKnowledgeDocumentRepository,
} from './infrastructure/persistence';

// Infrastructure Services & Adapters
import {
  OpenAiAdapter,
  GeminiAdapter,
  AiProviderFactory,
  AiQueryAdapter,
  AiServiceAuthService,
  EduviaAiClientService,
} from './infrastructure/services';

// Infrastructure Messaging
import { AiEventProcessor } from './infrastructure/messaging';

// Application CQRS
import { COMMAND_HANDLERS } from './application/commands';
import { QUERY_HANDLERS } from './application/queries';
import {
  AiActionExecutorService,
  AiToolGatewayService,
} from './application/services';

// Presentation
import {
  AiController,
  AiKnowledgeController,
  AiPromptTemplateController,
  TeacherAiController,
  InternalAiController,
} from './presentation/controllers';
import { PlatformSuperAdminGuard } from './presentation/guards/platform-super-admin.guard';
import { AiInternalGuard } from './presentation/guards/ai-internal.guard';
import { AiDictationGateway } from './presentation/gateways/ai-dictation.gateway';
import { AiService } from './presentation/services';

@Module({
  imports: [
    CqrsModule,
    ConfigModule,
    OrgModule,
    BillingModule,
    PlatformAdminModule,
    ClassroomModule,
    BoardModule,
    AssessmentModule,
    UserModule,
    ProgressModule,
    MessagingModule,
    BullModule.registerQueue({
      name: 'ai-events',
    }),
  ],
  controllers: [
    AiController,
    AiKnowledgeController,
    AiPromptTemplateController,
    TeacherAiController,
    InternalAiController,
  ],
  providers: [
    AuthGuard,
    OrganizationPermissionGuard,
    PlatformSuperAdminGuard,
    AiInternalGuard,
    AiQuotaGuard,
    // Presentation Service
    AiService,

    // CQRS Handlers & Application Services
    ...COMMAND_HANDLERS,
    ...QUERY_HANDLERS,
    AiToolGatewayService,
    AiActionExecutorService,

    // Mappers
    AiJobMapper,
    AiPromptTemplateMapper,
    AiConversationMapper,
    AiTeacherPreferenceMapper,
    AiAuditLogMapper,
    AiActionProposalMapper,
    AiActionExecutionMapper,
    AiTeacherDelegationPolicyMapper,
    AiKnowledgeDocumentMapper,

    // Repositories
    {
      provide: IAiJobRepository,
      useClass: PrismaAiJobRepository,
    },
    {
      provide: IAiPromptTemplateRepository,
      useClass: PrismaAiPromptTemplateRepository,
    },
    {
      provide: IAiConversationRepository,
      useClass: PrismaAiConversationRepository,
    },
    {
      provide: IAiTeacherPreferenceRepository,
      useClass: PrismaAiTeacherPreferenceRepository,
    },
    {
      provide: IAiAuditLogRepository,
      useClass: PrismaAiAuditLogRepository,
    },
    {
      provide: IAiActionProposalRepository,
      useClass: PrismaAiActionProposalRepository,
    },
    {
      provide: IAiActionExecutionRepository,
      useClass: PrismaAiActionExecutionRepository,
    },
    {
      provide: IAiTeacherDelegationPolicyRepository,
      useClass: PrismaAiTeacherDelegationPolicyRepository,
    },
    {
      provide: IAiKnowledgeDocumentRepository,
      useClass: PrismaAiKnowledgeDocumentRepository,
    },
    PrismaAiJobRepository,
    PrismaAiPromptTemplateRepository,
    PrismaAiConversationRepository,
    PrismaAiTeacherPreferenceRepository,
    PrismaAiAuditLogRepository,
    PrismaAiActionProposalRepository,
    PrismaAiActionExecutionRepository,
    PrismaAiTeacherDelegationPolicyRepository,
    PrismaAiKnowledgeDocumentRepository,

    // AI Providers & Internal Bridge Services
    OpenAiAdapter,
    GeminiAdapter,
    AiServiceAuthService,
    EduviaAiClientService,
    {
      provide: IAiProviderPort,
      useClass: OpenAiAdapter,
    },
    {
      provide: IAiProviderFactory,
      useClass: AiProviderFactory,
    },
    AiProviderFactory,

    // Shared Query Port
    {
      provide: IAiQueryPort,
      useClass: AiQueryAdapter,
    },
    AiQueryAdapter,

    // BullMQ Event Listeners & Gateways
    AiEventProcessor,
    AiDictationGateway,
  ],
  exports: [
    IAiQueryPort,
    AiQueryAdapter,
    IAiJobRepository,
    IAiPromptTemplateRepository,
    IAiConversationRepository,
    IAiTeacherPreferenceRepository,
    IAiAuditLogRepository,
    IAiActionProposalRepository,
    IAiActionExecutionRepository,
    IAiTeacherDelegationPolicyRepository,
    IAiKnowledgeDocumentRepository,
    AiServiceAuthService,
    EduviaAiClientService,
  ],
})
export class AiModule {}