import {
  BadRequestException,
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
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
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
  AiActionProposalStatus,
  AiAuditEventType,
  AiAuditOutcome,
  AiConversationStatus,
  AiDelegationCategory,
  AiInputMode,
  AiKnowledgeDocumentStatus,
  AiKnowledgeScope,
  AiMessageRole,
  filterUiNavigationCatalog,
} from '../../domain';
import { OrganizationPermission } from '../../../org/domain';
import { UserGateway } from '../../../user/presentation/gateways/user.gateway';
import {
  AppendAiMessageCommand,
  ApproveAiActionProposalCommand,
  ArchiveAiConversationCommand,
  CreateAiConversationCommand,
  DeleteKnowledgeDocumentCommand,
  IngestKnowledgeDocumentCommand,
  PrepareTeacherAiStreamCommand,
  PreparedTeacherAiStreamResult,
  RecordAiTurnAuditCommand,
  RejectAiActionProposalCommand,
  SendTeacherAiTurnCommand,
  SendTeacherAiTurnResult,
  SendTeacherVoiceTurnCommand,
  SendTeacherVoiceTurnResult,
  UpsertAiDelegationPolicyCommand,
  UpsertTeacherAiPreferenceCommand,
} from '../../application/commands';
import {
  AiActionProposalDto,
  AiConversationDetailDto,
  AiConversationSummaryDto,
  AiKnowledgeDocumentDto,
  AiTeacherDelegationPolicyDto,
  AiTeacherPreferenceDto,
  GetAiActionProposalByIdQuery,
  GetAiConversationDetailQuery,
  GetTeacherAiPreferencesQuery,
  ListAiActionProposalsQuery,
  ListAiActionProposalsResult,
  ListAiConversationsQuery,
  ListAiConversationsResult,
  ListAiDelegationPoliciesQuery,
  ListKnowledgeDocumentsQuery,
} from '../../application/queries';
import {
  AiServiceAuthService,
  EduviaAiClientService,
} from '../../infrastructure/services';
import {
  CreateAiConversationRequestDto,
  IngestKnowledgeDocumentRequestDto,
  RejectAiProposalRequestDto,
  ResumeTeacherAiTurnRequestDto,
  SendTeacherAiMessageRequestDto,
  SendTeacherVoiceTurnRequestDto,
  UpsertAiDelegationPolicyRequestDto,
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
    @Optional()
    private readonly userGateway?: UserGateway,
    @Optional()
    private readonly aiAuthService?: AiServiceAuthService,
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

  private buildTurnMetadata(
    metadata?: Record<string, any>,
    uiContext?: Record<string, any>,
    extra?: {
      effort?: string;
      contexts?: Array<Record<string, any>>;
      attachments?: Array<Record<string, any>>;
    },
  ): Record<string, any> {
    return {
      ...metadata,
      ...(uiContext ? { uiContext } : {}),
      ...(extra?.effort ? { effort: extra.effort } : {}),
      ...(extra?.contexts?.length ? { contexts: extra.contexts } : {}),
      ...(extra?.attachments?.length ? { attachments: extra.attachments } : {}),
    };
  }

  @Get('entitlements')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async getAiEntitlements(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
  ) {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const status = this.billingQueryPort
      ? await this.billingQueryPort.getOrgBillingStatus(orgId)
      : null;
    const planTier = status?.planTier ?? 'free';
    const purchasedBalance = status?.purchasedAiTokensBalance ?? 0;
    const canUseOrchestration = planTier !== 'free' || purchasedBalance > 0;
    return {
      planTier,
      canAccessAiFeatures: status?.canAccessAiFeatures ?? true,
      canUseOrchestration,
      aiTokensRemaining: status?.aiTokensRemaining ?? 10_000,
      monthlyAiTokenLimit: status?.monthlyAiTokenLimit ?? 10_000,
      maxAiModelTier: canUseOrchestration
        ? (status?.maxAiModelTier ?? 'low')
        : 'low',
    };
  }

  @Get('navigation-catalog')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public getNavigationCatalog(
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
  ) {
    return {
      views: filterUiNavigationCatalog(auth?.permissions ?? []),
    };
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
    @Query('status') status?: AiConversationStatus | 'ALL',
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ): Promise<ListAiConversationsResult> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const boundedLimit = Math.min(Math.max(limit ?? 20, 1), 100);
    const boundedOffset = Math.max(offset ?? 0, 0);
    const effectiveStatus =
      status === 'ALL' ? undefined : (status ?? AiConversationStatus.ACTIVE);

    return this.queryBus.execute(
      new ListAiConversationsQuery(
        orgId,
        teacherId,
        effectiveStatus,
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
        this.buildTurnMetadata(
          dto.metadata,
          dto.uiContext as Record<string, any> | undefined,
          {
            effort: dto.effort,
            contexts: dto.contexts as Array<Record<string, any>> | undefined,
            attachments: dto.attachments as Array<Record<string, any>> | undefined,
          },
        ),
        undefined,
        dto.effort,
        dto.contexts as Array<Record<string, any>> | undefined,
        dto.attachments as Array<Record<string, any>> | undefined,
      ),
    );
  }

  @Post('conversations/:conversationId/voice')
  @RateLimit({ limit: 15, ttlSeconds: 60 })
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async sendVoiceMessage(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
    @Body() dto: SendTeacherVoiceTurnRequestDto,
  ): Promise<SendTeacherVoiceTurnResult> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new SendTeacherVoiceTurnCommand(
        orgId,
        teacherId,
        conversationId,
        dto.audioBase64,
        dto.audioMimeType ?? 'audio/webm',
        dto.filename ?? 'utterance.webm',
        dto.synthesizeAudio ?? true,
        dto.voiceName ?? 'alloy',
        auth?.permissions ?? [],
        user.sessionId ?? null,
        undefined,
        this.buildTurnMetadata(
          dto.metadata,
          dto.uiContext as Record<string, any> | undefined,
        ),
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
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const inputMode = dto.inputMode ?? AiInputMode.TEXT;

    const turnMetadata = this.buildTurnMetadata(
      dto.metadata,
      dto.uiContext as Record<string, any> | undefined,
      {
        effort: dto.effort,
        contexts: dto.contexts as Array<Record<string, any>> | undefined,
        attachments: dto.attachments as Array<Record<string, any>> | undefined,
      },
    );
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
          turnMetadata,
          undefined,
          dto.retryMessageId,
        ),
      );

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(
      `event: user_message\ndata: ${JSON.stringify({ messageId: prepared.userMessageId })}\n\n`,
    );

    const upstreamAbort = new AbortController();
    const handleClientClose = () => {
      upstreamAbort.abort();
    };
    req.on('close', handleClientClose);

    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    const decoder = new TextDecoder();
    let sseBuffer = '';
    let donePayload: Record<string, any> | null = null;

    try {
      const upstream = await this.aiClient.streamTurn(
        {
          conversationId: prepared.conversationId,
          message: dto.message,
          inputMode,
          effort: dto.effort,
          correlationId: prepared.correlationId,
          teacherContextToken: prepared.teacherContextToken,
          maxAllowedTier: prepared.maxAllowedTier,
          preloadedContext: prepared.preloadedContext,
          permittedTools: prepared.permittedTools,
          contexts: dto.contexts as Array<Record<string, any>> | undefined,
          attachments: dto.attachments as Array<Record<string, any>> | undefined,
          metadata: turnMetadata,
        },
        upstreamAbort.signal,
      );

      reader = upstream.getReader();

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
        const interrupted = Boolean(donePayload.interrupted);
        const usage = (donePayload.usage ?? {}) as Record<string, any>;
        const totalTokens =
          typeof usage.total_tokens === 'number' ? usage.total_tokens : 0;

        const [, , consumedQuota] = await Promise.all([
          !interrupted &&
          typeof donePayload.assistant_message === 'string' &&
          donePayload.assistant_message.trim()
            ? this.commandBus.execute(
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
              )
            : Promise.resolve(null),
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
            : Promise.resolve(null),
        ]);

        if (consumedQuota) {
          this.userGateway?.aiTokenUsageUpdated(orgId, {
            orgId,
            monthlyLimit: consumedQuota.monthlyTokenLimit,
            monthlyUsed: consumedQuota.monthlyTokensUsed,
            purchasedBalance: consumedQuota.purchasedTokensBalance,
            tokensRemaining: consumedQuota.tokensRemaining,
          });
        }
      }
    } catch (error) {
      if (!upstreamAbort.signal.aborted) {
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
        if (!res.writableEnded) {
          res.write(
            `event: error\ndata: ${JSON.stringify({ message: (error as Error).message })}\n\n`,
          );
        }
      }
    } finally {
      req.off('close', handleClientClose);
      reader?.releaseLock();
      if (!res.writableEnded) {
        res.end();
      }
    }
  }

  @Post('conversations/:conversationId/resume')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async resumeConversationTurn(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
    @Body() dto: ResumeTeacherAiTurnRequestDto,
  ) {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const correlationId = `resume-${conversationId}-${Date.now()}`;
    const teacherContextToken = this.aiAuthService?.mintTeacherContextToken({
      teacherId,
      orgId,
      conversationId,
      sessionId: user.sessionId ?? null,
      correlationId,
      permissionsSnapshot: auth?.permissions ?? [],
      billingTier: 'standard',
    });
    if (!teacherContextToken) {
      throw new BadRequestException('AI service auth is not configured.');
    }

    const result = await this.aiClient.resumeTurn({
      conversationId,
      decision: dto.decision,
      editedArguments: dto.editedArguments,
      feedback: dto.feedback,
      correlationId,
      teacherContextToken,
      metadata: dto.metadata ?? {},
    });

    if (result.assistantMessage && !result.interrupted) {
      await this.commandBus.execute(
        new AppendAiMessageCommand(
          conversationId,
          orgId,
          teacherId,
          AiMessageRole.ASSISTANT,
          result.assistantMessage,
          AiInputMode.TEXT,
          {
            citations: result.citations,
            toolExecutionsSummary: result.toolExecutionsSummary,
            usage: result.usage,
            provider: result.provider,
            model: result.model,
            finishReason: result.finishReason,
            correlationId,
          },
          result.summaryUpdate ?? undefined,
        ),
      );
    }

    return result;
  }

  @Post('conversations/:conversationId/resume/stream')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async streamResumeConversationTurn(
    @Param('organizationId') paramOrgId: string,
    @Param('conversationId') conversationId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @CurrentOrganizationAuthorization()
    auth: OrganizationAuthorizationDTO | undefined,
    @Body() dto: ResumeTeacherAiTurnRequestDto,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    const correlationId = `resume-${conversationId}-${Date.now()}`;
    const teacherContextToken = this.aiAuthService?.mintTeacherContextToken({
      teacherId,
      orgId,
      conversationId,
      sessionId: user.sessionId ?? null,
      correlationId,
      permissionsSnapshot: auth?.permissions ?? [],
      billingTier: 'standard',
    });
    if (!teacherContextToken) {
      throw new BadRequestException('AI service auth is not configured.');
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const upstreamAbort = new AbortController();
    const handleClientClose = () => upstreamAbort.abort();
    req.on('close', handleClientClose);
    let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    const decoder = new TextDecoder();
    let sseBuffer = '';
    let doneEvent: Record<string, any> | null = null;

    try {
      const upstream = await this.aiClient.streamResumeTurn(
        {
          conversationId,
          decision: dto.decision,
          editedArguments: dto.editedArguments,
          feedback: dto.feedback,
          correlationId,
          teacherContextToken,
          metadata: dto.metadata ?? {},
        },
        upstreamAbort.signal,
      );
      reader = upstream.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        const chunkText = decoder.decode(value, { stream: true });
        res.write(chunkText);
        sseBuffer += chunkText;
        let splitIndex = sseBuffer.indexOf('\n\n');
        while (splitIndex !== -1) {
          const frame = sseBuffer.slice(0, splitIndex);
          sseBuffer = sseBuffer.slice(splitIndex + 2);
          const parsedDone = this.extractDoneEvent(frame);
          if (parsedDone) {
            doneEvent = parsedDone;
          }
          splitIndex = sseBuffer.indexOf('\n\n');
        }
      }
      if (sseBuffer.trim()) {
        const parsedDone = this.extractDoneEvent(sseBuffer);
        if (parsedDone) {
          doneEvent = parsedDone;
        }
      }

      if (doneEvent) {
        const rawAssistantMsg =
          doneEvent.assistant_message ?? doneEvent.assistantMessage;
        const assistantMessage =
          typeof rawAssistantMsg === 'string' ? rawAssistantMsg.trim() : '';
        if (assistantMessage) {
          await this.commandBus.execute(
            new AppendAiMessageCommand(
              conversationId,
              orgId,
              teacherId,
              AiMessageRole.ASSISTANT,
              assistantMessage,
              AiInputMode.TEXT,
              {
                correlationId,
                citations: doneEvent.citations ?? [],
                toolExecutionsSummary:
                  doneEvent.tool_executions_summary ??
                  doneEvent.toolExecutions ??
                  [],
                interrupts: doneEvent.interrupts ?? [],
                usage: doneEvent.usage ?? null,
                provider: doneEvent.provider,
                model: doneEvent.model,
                finishReason: doneEvent.finish_reason,
                resumedDecision: dto.decision,
              },
              typeof doneEvent.summary_update === 'string'
                ? doneEvent.summary_update
                : undefined,
            ),
          );
        }
      }
    } catch (error) {
      if (!upstreamAbort.signal.aborted && !res.writableEnded) {
        res.write(
          `event: error\ndata: ${JSON.stringify({ message: (error as Error).message })}\n\n`,
        );
      }
    } finally {
      req.off('close', handleClientClose);
      reader?.releaseLock();
      if (!res.writableEnded) {
        res.end();
      }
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

  @Get('actions/proposals')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async listActionProposals(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Query('status') status?: AiActionProposalStatus,
    @Query('conversationId') conversationId?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ): Promise<ListAiActionProposalsResult> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.queryBus.execute(
      new ListAiActionProposalsQuery(
        orgId,
        teacherId,
        status,
        conversationId,
        limit ?? 20,
        offset ?? 0,
      ),
    );
  }

  @Get('actions/:proposalId')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async getActionProposal(
    @Param('organizationId') paramOrgId: string,
    @Param('proposalId') proposalId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<AiActionProposalDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.queryBus.execute(
      new GetAiActionProposalByIdQuery(proposalId, orgId, teacherId),
    );
  }

  @Post('actions/:proposalId/approve')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async approveActionProposal(
    @Param('organizationId') paramOrgId: string,
    @Param('proposalId') proposalId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentOrganizationAuthorization() orgAuth: OrganizationAuthorizationDTO,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<AiActionProposalDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new ApproveAiActionProposalCommand(
        proposalId,
        orgId,
        teacherId,
        orgAuth.permissions,
      ),
    );
  }

  @Post('actions/:proposalId/reject')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async rejectActionProposal(
    @Param('organizationId') paramOrgId: string,
    @Param('proposalId') proposalId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: RejectAiProposalRequestDto,
  ): Promise<AiActionProposalDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new RejectAiActionProposalCommand(
        proposalId,
        orgId,
        teacherId,
        dto?.reason ?? null,
      ),
    );
  }

  @Get('delegation-policies')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async listDelegationPolicies(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ): Promise<AiTeacherDelegationPolicyDto[]> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.queryBus.execute(
      new ListAiDelegationPoliciesQuery(orgId, teacherId),
    );
  }

  @Put('delegation-policies/:category')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_DELEGATION_MANAGE)
  public async upsertDelegationPolicy(
    @Param('organizationId') paramOrgId: string,
    @Param('category') categoryParam: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: UpsertAiDelegationPolicyRequestDto,
  ): Promise<AiTeacherDelegationPolicyDto> {
    const validCategories = Object.values(AiDelegationCategory) as string[];
    if (!validCategories.includes(categoryParam)) {
      throw new BadRequestException(
        `Invalid delegation policy category '${categoryParam}'.`,
      );
    }
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const teacherId = user.userId || user.sub;
    return this.commandBus.execute(
      new UpsertAiDelegationPolicyCommand(
        orgId,
        teacherId,
        categoryParam as AiDelegationCategory,
        dto.mode,
        dto.constraints,
      ),
    );
  }

  @Post('knowledge/documents')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(
    OrganizationPermission.ORGANIZATION_POLICY_UPDATE,
  )
  public async ingestKnowledgeDocument(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: IngestKnowledgeDocumentRequestDto,
  ): Promise<AiKnowledgeDocumentDto> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const actorId = user.userId || user.sub;
    return this.commandBus.execute(
      new IngestKnowledgeDocumentCommand(
        orgId,
        AiKnowledgeScope.ORGANIZATION,
        dto.docType,
        dto.title,
        dto.sourceUri,
        dto.content,
        actorId,
      ),
    );
  }

  @Get('knowledge/documents')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(OrganizationPermission.AI_ASSISTANT_USE)
  public async listKnowledgeDocuments(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @Query('includeGlobal') includeGlobal?: string,
    @Query('status') status?: AiKnowledgeDocumentStatus,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('offset', new ParseIntPipe({ optional: true })) offset?: number,
  ): Promise<AiKnowledgeDocumentDto[]> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    return this.queryBus.execute(
      new ListKnowledgeDocumentsQuery(
        orgId,
        includeGlobal !== 'false',
        status,
        limit ?? 50,
        offset ?? 0,
      ),
    );
  }

  @Delete('knowledge/documents/:documentId')
  @AllowWithoutAiQuota()
  @RequireOrganizationPermissions(
    OrganizationPermission.ORGANIZATION_POLICY_UPDATE,
  )
  public async deleteKnowledgeDocument(
    @Param('organizationId') paramOrgId: string,
    @Param('documentId') documentId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
  ): Promise<{ deleted: boolean }> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    return this.commandBus.execute(
      new DeleteKnowledgeDocumentCommand(documentId, orgId, false),
    );
  }

  @Post('dictate')
  @AllowWithoutAiQuota()
  public async dictateAudio(
    @Param('organizationId') paramOrgId: string,
    @CurrentOrganizationId() currentOrgId: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
    @Body()
    body: {
      audioBase64?: string;
      audioMimeType?: string;
      draftPrefix?: string;
      contextHints?: string[];
    },
  ): Promise<{ transcript: string; rawSegment: string; sttProvider: string }> {
    const orgId = this.requireOrgId(paramOrgId, currentOrgId);
    const audioBase64 =
      typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    if (!audioBase64) {
      throw new BadRequestException('Recorded audio payload is required.');
    }
    if (!this.aiAuthService) {
      throw new BadRequestException('AI service auth is not configured.');
    }

    const sessionId = uuidv4();
    const teacherContextToken = this.aiAuthService.mintTeacherContextToken({
      teacherId: user.userId,
      orgId,
      conversationId: sessionId,
      sessionId,
      permissionsSnapshot: ['ai:assistant:use'],
      billingTier: 'free',
      ttlSeconds: 300,
    });

    const result = await this.aiClient.dictateChunk({
      sessionId,
      action: 'final',
      audioBase64,
      audioMimeType: body.audioMimeType || 'audio/webm',
      draftPrefix: body.draftPrefix ?? '',
      contextHints: Array.isArray(body.contextHints) ? body.contextHints : [],
      resetSegment: false,
      correlationId: uuidv4(),
      teacherContextToken,
    });

    return {
      transcript: result.transcript,
      rawSegment: result.rawSegment,
      sttProvider: result.sttProvider,
    };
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
