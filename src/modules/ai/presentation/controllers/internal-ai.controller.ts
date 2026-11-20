import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Request } from 'express';
import { AiInputMode } from '../../domain';
import {
  AppendAiMessageCommand,
  ExecuteAiReadToolCommand,
  ExecuteAiReadToolResult,
} from '../../application/commands';
import {
  AiMessageDto,
  GetAiToolsCatalogQuery,
  GetAiToolsCatalogResult,
  GetInternalAiContextQuery,
  InternalAiContextDto,
} from '../../application/queries';
import {
  InternalAppendAiMessageRequestDto,
  InternalExecuteAiToolRequestDto,
} from '../dto';
import {
  AiInternalGuard,
  AiInternalRequestContext,
} from '../guards/ai-internal.guard';

type InternalAiHttpRequest = Request & {
  aiInternalContext?: AiInternalRequestContext;
};

@ApiExcludeController()
@Controller('internal/ai')
@UseGuards(AiInternalGuard)
export class InternalAiController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  private requireContext(req: InternalAiHttpRequest): AiInternalRequestContext {
    if (!req.aiInternalContext) {
      throw new ForbiddenException('Missing internal AI request context.');
    }
    return req.aiInternalContext;
  }

  private readHeader(
    req: Request,
    name: string,
  ): string | undefined {
    const val = req.headers[name] ?? req.headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] : val;
  }

  @Get('context')
  public async getContext(
    @Req() req: InternalAiHttpRequest,
    @Query('conversationId') conversationId?: string,
    @Query('includeWorkspaceSummary') includeWorkspaceSummary?: string,
  ): Promise<InternalAiContextDto> {
    const ctx = this.requireContext(req);
    const resolvedConversationId =
      conversationId || ctx.teacherContext.conversation_id;

    if (resolvedConversationId !== ctx.teacherContext.conversation_id) {
      throw new ForbiddenException(
        'Conversation ID does not match signed teacher context.',
      );
    }

    const includeSummary = includeWorkspaceSummary !== 'false';
    return this.queryBus.execute(
      new GetInternalAiContextQuery(
        ctx.teacherContext.org_id,
        ctx.teacherContext.teacher_id,
        resolvedConversationId,
        ctx.livePermissions,
        ctx.billingTier,
        includeSummary,
      ),
    );
  }

  @Post('conversations/:conversationId/messages')
  public async appendMessage(
    @Req() req: InternalAiHttpRequest,
    @Param('conversationId') conversationId: string,
    @Body() dto: InternalAppendAiMessageRequestDto,
  ): Promise<AiMessageDto> {
    const ctx = this.requireContext(req);
    if (!conversationId) {
      throw new BadRequestException('conversationId is required.');
    }
    if (conversationId !== ctx.teacherContext.conversation_id) {
      throw new ForbiddenException(
        'Conversation ID does not match signed teacher context.',
      );
    }

    return this.commandBus.execute(
      new AppendAiMessageCommand(
        conversationId,
        ctx.teacherContext.org_id,
        ctx.teacherContext.teacher_id,
        dto.role,
        dto.content,
        dto.inputMode ?? AiInputMode.TEXT,
        dto.metadata ?? null,
        dto.summaryUpdate,
      ),
    );
  }

  @Get('tools/catalog')
  public async getToolsCatalog(
    @Req() req: InternalAiHttpRequest,
  ): Promise<GetAiToolsCatalogResult> {
    const ctx = this.requireContext(req);
    return this.queryBus.execute(
      new GetAiToolsCatalogQuery(ctx.livePermissions),
    );
  }

  @Post('tools/execute')
  public async executeReadTool(
    @Req() req: InternalAiHttpRequest,
    @Body() dto: InternalExecuteAiToolRequestDto,
  ): Promise<ExecuteAiReadToolResult> {
    const ctx = this.requireContext(req);
    const correlationId =
      this.readHeader(req, 'x-correlation-id') ||
      ctx.teacherContext.correlation_id ||
      ctx.jti;
    const idempotencyKey =
      dto.idempotencyKey || this.readHeader(req, 'idempotency-key');

    return this.commandBus.execute(
      new ExecuteAiReadToolCommand(
        ctx.teacherContext.org_id,
        ctx.teacherContext.teacher_id,
        ctx.teacherContext.conversation_id,
        correlationId,
        ctx.livePermissions,
        dto.toolName,
        dto.arguments ?? {},
        idempotencyKey,
      ),
    );
  }
}
