import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Optional,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  AiQuotaGuard,
  AllowWithoutAiQuota,
  AuthGuard,
  CurrentOrganizationAuthorization,
  CurrentOrganizationId,
  CurrentUser,
  IBillingQueryPort,
  OrganizationPermissionGuard,
  RateLimit,
  RequireOrganizationPermissions,
  type CurrentUserPayload,
  type OrganizationAuthorizationDTO,
} from '@modules/shared';
import {
  AiAuditEventType,
  AiAuditOutcome,
  AiConversationStatus,
  AiInputMode,
  AiMessageRole,
} from '../../domain';
import { OrganizationPermission } from '../../../org/domain';
import {
  AppendAiMessageCommand,
  ArchiveAiConversationCommand,
  CreateAiConversationCommand,
  PrepareTeacherAiStreamCommand,
  PreparedTeacherAiStreamResult,
  RecordAiTurnAuditCommand,
  SendTeacherAiTurnCommand,
  SendTeacherAiTurnResult,
  UpsertTeacherAiPreferenceCommand,
} from '../../application/commands';
import {
  AiConversationDetailDto,
  AiConversationSummaryDto,
  AiTeacherPreferenceDto,
  GetAiConversationDetailQuery,
  GetTeacherAiPreferencesQuery,
  ListAiConversationsQuery,
  ListAiConversationsResult,
} from '../../application/queries';
import { EduviaAiClientService } from '../../infrastructure/services';
import {
  CreateAiConversationRequestDto,
  SendTeacherAiMessageRequestDto,
  UpsertTeacherAiPreferenceRequestDto,
} from '../dto';

@ApiTags('Teacher AI Assistant')
@ApiBearerAuth()
@Controller('organizations/:organizationId/ai')
@UseGuards(AuthGuard, OrganizationPermissionGuard, AiQuotaGuard)
export class TeacherAiController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly aiClient: EduviaAiClientService,
    @Optional()
    @Inject(IBillingQueryPort)
    private readonly billingQueryPort?: IBillingQueryPort,
  ) {}

  private requireOrgId(
    paramOrgId: string,
    resolvedOrgId?: string,
  ): string {
    const orgId = resolvedOrgId || paramOrgId;
    if (!orgId) {
      throw new ForbiddenException('Organization context is required.');
    }
    return orgId;
  }

  @Post('conversations')
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async createConversation(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateAiConversationRequestDto,
  ): Promise<AiConversationSummaryDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new CreateAiConversationCommand(orgId, teacherId, dto.title ?? null),
    );
  }

  @Get('conversations')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async listConversations(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Query('status') status?: AiConversationStatus,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ): Promise<ListAiConversationsResult> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const boundedLimit = Math.min(Math.max(limit ?? 20, 1), 100);
    const boundedOffset = Math.max(offset ?? 0, 0);

    return this.queryBus.execute(
      new ListAiConversationsQuery(
        orgId,
        teacherId,
        status,
        boundedLimit,
        boundedOffset,
      ),
    );
  }

  @Get('conversations/:conversationId')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async getConversationDetail(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Query('messageLimit', new ParseIntPipe({ optional: true }))
    messageLimit?: number,
  ): Promise<AiConversationDetailDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const boundedMessages = Math.min(Math.max(messageLimit ?? 50, 1), 200);

    return this.queryBus.execute(
      new GetAiConversationDetailQuery(
        conversationId,
        orgId,
        teacherId,
        boundedMessages,
      ),
    );
  }

  @Delete('conversations/:conversationId')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async archiveConversation(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<AiConversationSummaryDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new ArchiveAiConversationCommand(conversationId, orgId, teacherId),
    );
  }

  @Post('conversations/:conversationId/messages')
  @RateLimit({ limit: 20, ttlSeconds: 60 })
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async sendMessage(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
    @Body() dto: SendTeacherAiMessageRequestDto,
  ): Promise<SendTeacherAiTurnResult> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new SendTeacherAiTurnCommand(
        orgId,
        teacherId,
        conversationId,
        dto.message,
        dto.inputMode ?? AiInputMode.TEXT,
        auth?.permissions ?? [],
        user.sessionId ?? null,
        dto.metadata ?? {},
      ),
    );
  }

  @Post('conversations/:conversationId/messages/stream')
  @RateLimit({ limit: 20, ttlSeconds: 60 })
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async streamMessage(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
    @Body() dto: SendTeacherAiMessageRequestDto,
    @Res() res: Response,
  ): Promise<void> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const inputMode = dto.inputMode ?? AiInputMode.TEXT;

    const prepared: PreparedTeacherAiStreamResult =
      await this.commandBus.execute(
        new PrepareTeacherAiStreamCommand(
          orgId,
          teacherId,
          conversationId,
          dto.message,
          inputMode,
          auth?.permissions ?? [],
          user.sessionId ?? null,
          dto.metadata ?? {},
        ),
      );

    const upstream = await this.aiClient.streamTurn({
      conversationId: prepared.conversationId,
      message: dto.message,
      inputMode,
      correlationId: prepared.correlationId,
      teacherContextToken: prepared.teacherContextToken,
      maxAllowedTier: prepared.maxAllowedTier,
      preloadedContext: prepared.preloadedContext,
      permittedTools: prepared.permittedTools,
      metadata: dto.metadata ?? {},
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const reader = upstream.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = '';
    let donePayload: Record<string, any> | null = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        const chunkText = decoder.decode(value, { stream: true });
        res.write(chunkText);

        sseBuffer += chunkText;
        const frames = sseBuffer.split('\n\n');
        sseBuffer = frames.pop() ?? '';
        for (const frame of frames) {
          const parsed = this.extractDoneEvent(frame);
          if (parsed) {
            donePayload = parsed;
          }
        }
      }

      if (sseBuffer.trim()) {
        const parsed = this.extractDoneEvent(sseBuffer);
        if (parsed) {
          donePayload = parsed;
        }
      }

      if (donePayload && typeof donePayload.assistant_message === 'string') {
        const outOfScope = Boolean(donePayload.out_of_scope);
        const usage = (donePayload.usage ?? {}) as Record<string, any>;
        const totalTokens =
          typeof usage.total_tokens === 'number' ? usage.total_tokens : 0;

        await Promise.all([
          this.commandBus.execute(
            new AppendAiMessageCommand(
              prepared.conversationId,
              orgId,
              teacherId,
              AiMessageRole.ASSISTANT,
              donePayload.assistant_message,
              inputMode,
              {
                citations: donePayload.citations ?? [],
                proposalsCreated: donePayload.proposals_created ?? [],
                toolExecutionsSummary:
                  donePayload.tool_executions_summary ?? [],
                usage: donePayload.usage ?? {},
                provider: donePayload.provider,
                model: donePayload.model,
                finishReason: donePayload.finish_reason,
                outOfScope,
                correlationId: prepared.correlationId,
              },
              typeof donePayload.summary_update === 'string'
                ? donePayload.summary_update
                : undefined,
            ),
          ),
          this.commandBus.execute(
            new RecordAiTurnAuditCommand(
              orgId,
              teacherId,
              prepared.conversationId,
              prepared.correlationId,
              outOfScope
                ? AiAuditEventType.TURN_REFUSED
                : AiAuditEventType.TURN_COMPLETED,
              outOfScope ? AiAuditOutcome.DENIED : AiAuditOutcome.SUCCESS,
              typeof donePayload.provider === 'string'
                ? donePayload.provider
                : null,
              typeof donePayload.model === 'string' ? donePayload.model : null,
              totalTokens || null,
            ),
          ),
          totalTokens > 0 && this.billingQueryPort?.consumeAiTokens
            ? this.billingQueryPort.consumeAiTokens(
                orgId,
                totalTokens,
                prepared.correlationId,
                {
                  conversationId: prepared.conversationId,
                  provider: donePayload.provider,
                  model: donePayload.model,
                },
              )
            : Promise.resolve(),
        ]);
      }
    } catch (error) {
      await this.commandBus.execute(
        new RecordAiTurnAuditCommand(
          orgId,
          teacherId,
          prepared.conversationId,
          prepared.correlationId,
          AiAuditEventType.TURN_FAILED,
          AiAuditOutcome.FAILED,
          null,
          null,
          null,
          null,
          { error: (error as Error).message },
        ),
      );
      res.write(
        `event: error\ndata: ${JSON.stringify({ message: (error as Error).message })}\n\n`,
      );
    } finally {
      reader.releaseLock();
      res.end();
    }
  }

  @Get('preferences')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async getPreferences(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.queryBus.execute(
      new GetTeacherAiPreferencesQuery(orgId, teacherId),
    );
  }

  @Put('preferences')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async upsertPreferences(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpsertTeacherAiPreferenceRequestDto,
  ): Promise<AiTeacherPreferenceDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new UpsertTeacherAiPreferenceCommand(
        orgId,
        teacherId,
        dto.tone,
        dto.voiceEnabled,
        dto.customNotes,
      ),
    );
  }

  private extractDoneEvent(frame: string): Record<string, any> | null {
    const lines = frame.split(/\r?\n/);
    let eventName = '';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice('data:'.length).trim());
      }
    }
    if (eventName !== 'done' || dataLines.length === 0) {
      return null;
    }
    try {
      const parsed = JSON.parse(dataLines.join('\n'));
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, any>)
        : null;
    } catch {
      return null;
    }
  }
}
