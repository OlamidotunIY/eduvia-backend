import {
  BadGatewayException,
  GatewayTimeoutException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiModelTierLevel } from '@modules/shared';
import {
  AiServiceAuthService,
  canonicalJson,
} from './ai-service-auth.service';

export interface RunAgentTurnRemoteRequest {
  conversationId: string;
  message: string;
  inputMode: 'text' | 'voice';
  effort?: AiModelTierLevel;
  correlationId: string;
  teacherContextToken: string;
  maxAllowedTier?: AiModelTierLevel;
  preloadedContext?: Record<string, any> | null;
  permittedTools?: Array<Record<string, any>> | null;
  contexts?: Array<Record<string, any>>;
  attachments?: Array<Record<string, any>>;
  metadata?: Record<string, any>;
}

export interface AgentUsageDto {
  inputTokens: number;
  outputTokens: number;
  reasoningTokens?: number;
  totalTokens: number;
  contextLimit?: number;
  estimatedCostUsd: number;
  latencyMs: number;
}

export interface AgentInterruptSummaryDto {
  interruptId: string;
  toolName: string;
  arguments: Record<string, any>;
  humanSummary: string;
  riskLevel?: string | null;
  allowedDecisions: Array<'approve' | 'edit' | 'reject'>;
}

export interface ResumeAgentTurnRemoteRequest {
  conversationId: string;
  decision: 'approve' | 'edit' | 'reject';
  editedArguments?: Record<string, any> | null;
  feedback?: string | null;
  correlationId: string;
  teacherContextToken: string;
  maxAllowedTier?: AiModelTierLevel;
  permittedTools?: Array<Record<string, any>> | null;
  metadata?: Record<string, any>;
}

export interface AgentTurnRemoteResponse {
  conversationId: string;
  assistantMessage: string;
  citations: Array<Record<string, any>>;
  proposalsCreated: Array<Record<string, any>>;
  toolExecutionsSummary: Array<Record<string, any>>;
  interrupts?: AgentInterruptSummaryDto[];
  interrupted?: boolean;
  usage: AgentUsageDto;
  provider: string;
  model: string;
  finishReason: string;
  outOfScope: boolean;
  summaryUpdate?: string | null;
  correlationId: string;
}

export interface IngestKnowledgeDocumentRemoteRequest {
  documentId: string;
  orgId: string | null;
  scope: 'global' | 'organization';
  docType: string;
  title: string;
  sourceUri: string;
  content: string;
  contentHash: string;
  version: number;
  correlationId: string;
}

export interface IngestKnowledgeDocumentRemoteResponse {
  documentId: string;
  chunkCount: number;
  status: string;
  indexName: string;
}

export interface RunVoiceTurnRemoteRequest {
  conversationId: string;
  audioBase64: string;
  audioMimeType: string;
  filename?: string;
  synthesizeAudio?: boolean;
  voiceName?: string;
  correlationId: string;
  teacherContextToken: string;
  maxAllowedTier?: AiModelTierLevel;
  preloadedContext?: Record<string, any> | null;
  permittedTools?: Array<Record<string, any>> | null;
  metadata?: Record<string, any>;
}

export interface VoiceTurnRemoteResponse extends AgentTurnRemoteResponse {
  transcript: string;
  sttProvider: string;
  audioBase64?: string | null;
  audioMimeType?: string | null;
  ttsProvider?: string | null;
}

export interface DictateChunkRemoteRequest {
  sessionId: string;
  action: 'chunk' | 'final' | 'cancel';
  audioBase64?: string;
  audioMimeType?: string;
  filename?: string;
  draftPrefix?: string;
  contextHints?: string[];
  resetSegment?: boolean;
  maxAllowedTier?: AiModelTierLevel;
  correlationId: string;
  teacherContextToken: string;
}

export interface DictateChunkRemoteResponse {
  sessionId: string;
  transcript: string;
  segmentText: string;
  rawSegment: string;
  sttProvider: string;
  isFinal: boolean;
}

@Injectable()
export class EduviaAiClientService {
  private readonly logger = new Logger(EduviaAiClientService.name);
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AiServiceAuthService,
  ) {
    this.baseUrl = (
      this.configService.get<string>('EDUVIA_AI_INTERNAL_URL') ??
      'http://localhost:8000'
    ).replace(/\/+$/, '');
    this.timeoutMs = Number(
      this.configService.get<string>('AI_REQUEST_TIMEOUT_MS') ?? 25000,
    );
  }

  private buildTurnPayload(req: RunAgentTurnRemoteRequest): Record<string, any> {
    const normalizedEffort =
      req.effort === 'low' || req.effort === 'medium' || req.effort === 'high'
        ? req.effort
        : 'medium';
    const payload: Record<string, any> = {
      conversation_id: req.conversationId,
      message: req.message,
      input_mode: req.inputMode,
      effort: normalizedEffort,
      correlation_id: req.correlationId,
      metadata: req.metadata ?? {},
    };
    if (req.maxAllowedTier) {
      payload.max_allowed_tier = req.maxAllowedTier;
    }
    if (req.preloadedContext) {
      payload.preloaded_context = req.preloadedContext;
    }
    if (req.permittedTools) {
      payload.permitted_tools = req.permittedTools;
    }
    if (req.contexts?.length) {
      payload.contexts = req.contexts;
    }
    if (req.attachments?.length) {
      payload.attachments = req.attachments;
    }
    return payload;
  }

  public async runTurn(
    req: RunAgentTurnRemoteRequest,
  ): Promise<AgentTurnRemoteResponse> {
    const path = '/v1/agent/turn';
    const payload = this.buildTurnPayload(req);

    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';
    headers['Accept'] = 'application/json';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );

    const data = (await response.json()) as Record<string, any>;
    return this.mapAgentTurnResponse(data, req.conversationId, req.correlationId);
  }

  private mapInterrupts(raw: unknown): AgentInterruptSummaryDto[] {
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw
      .filter((item): item is Record<string, any> => item !== null && typeof item === 'object')
      .map((item) => ({
        interruptId: String(item.interrupt_id ?? ''),
        toolName: String(item.tool_name ?? ''),
        arguments:
          item.arguments && typeof item.arguments === 'object'
            ? (item.arguments as Record<string, any>)
            : {},
        humanSummary: String(item.human_summary ?? ''),
        riskLevel: typeof item.risk_level === 'string' ? item.risk_level : null,
        allowedDecisions: Array.isArray(item.allowed_decisions)
          ? item.allowed_decisions
          : ['approve', 'edit', 'reject'],
      }));
  }

  private mapAgentTurnResponse(
    data: Record<string, any>,
    fallbackConversationId: string,
    fallbackCorrelationId: string,
  ): AgentTurnRemoteResponse {
    const usage = (data.usage ?? {}) as Record<string, any>;
    const interrupts = this.mapInterrupts(data.interrupts);
    return {
      conversationId: String(data.conversation_id ?? fallbackConversationId),
      assistantMessage: String(data.assistant_message ?? ''),
      citations: Array.isArray(data.citations) ? data.citations : [],
      proposalsCreated: Array.isArray(data.proposals_created)
        ? data.proposals_created
        : [],
      toolExecutionsSummary: Array.isArray(data.tool_executions_summary)
        ? data.tool_executions_summary
        : [],
      interrupts,
      interrupted: Boolean(data.interrupted) || interrupts.length > 0,
      usage: {
        inputTokens: Number(usage.input_tokens ?? 0),
        outputTokens: Number(usage.output_tokens ?? 0),
        reasoningTokens: Number(usage.reasoning_tokens ?? 0),
        totalTokens: Number(usage.total_tokens ?? 0),
        contextLimit: Number(usage.context_limit ?? 128000),
        estimatedCostUsd: Number(usage.estimated_cost_usd ?? 0),
        latencyMs: Number(usage.latency_ms ?? 0),
      },
      provider: String(data.provider ?? 'unknown'),
      model: String(data.model ?? 'unknown'),
      finishReason: String(data.finish_reason ?? 'completed'),
      outOfScope: Boolean(data.out_of_scope),
      summaryUpdate:
        typeof data.summary_update === 'string' ? data.summary_update : null,
      correlationId: String(data.correlation_id ?? fallbackCorrelationId),
    };
  }

  private buildResumePayload(req: ResumeAgentTurnRemoteRequest): Record<string, any> {
    const payload: Record<string, any> = {
      conversation_id: req.conversationId,
      decision: req.decision,
      correlation_id: req.correlationId,
      metadata: req.metadata ?? {},
    };
    if (req.editedArguments) {
      payload.edited_arguments = req.editedArguments;
    }
    if (req.feedback) {
      payload.feedback = req.feedback;
    }
    if (req.maxAllowedTier) {
      payload.max_allowed_tier = req.maxAllowedTier;
    }
    if (req.permittedTools) {
      payload.permitted_tools = req.permittedTools;
    }
    return payload;
  }

  public async resumeTurn(
    req: ResumeAgentTurnRemoteRequest,
  ): Promise<AgentTurnRemoteResponse> {
    const path = '/v1/agent/turn/resume';
    const payload = this.buildResumePayload(req);
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';
    headers['Accept'] = 'application/json';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    return this.mapAgentTurnResponse(data, req.conversationId, req.correlationId);
  }

  public async streamResumeTurn(
    req: ResumeAgentTurnRemoteRequest,
    externalSignal?: AbortSignal,
  ): Promise<ReadableStream<Uint8Array>> {
    const path = '/v1/agent/turn/resume/stream';
    const payload = this.buildResumePayload(req);
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';
    headers['Accept'] = 'text/event-stream';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: externalSignal ?? AbortSignal.timeout(Math.max(this.timeoutMs, 45_000)),
      },
      path,
    );
    if (!response.body) {
      throw new BadGatewayException(
        'eduvia-ai resume SSE stream returned an empty response body.',
      );
    }
    return response.body;
  }

  public async streamTurn(
    req: RunAgentTurnRemoteRequest,
    externalSignal?: AbortSignal,
  ): Promise<ReadableStream<Uint8Array>> {
    const path = '/v1/agent/turn/stream';
    const payload = this.buildTurnPayload(req);

    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';
    headers['Accept'] = 'text/event-stream';

    // Guard only initial connection handshake; once SSE headers arrive, keep the stream open
    // across multi-step tool executions without cutting off at 25s.
    const handshakeController = new AbortController();
    const handshakeTimeoutMs = Math.max(this.timeoutMs, 45_000);
    const handshakeTimer = setTimeout(
      () => handshakeController.abort(new DOMException('SSE handshake timed out', 'TimeoutError')),
      handshakeTimeoutMs,
    );
    const combinedSignal = externalSignal
      ? AbortSignal.any([handshakeController.signal, externalSignal])
      : handshakeController.signal;

    let response: Response;
    try {
      response = await this.performFetch(
        `${this.baseUrl}${path}`,
        {
          method: 'POST',
          headers,
          body: canonicalJson(payload),
          signal: combinedSignal,
        },
        path,
      );
    } finally {
      clearTimeout(handshakeTimer);
    }

    if (!response.body) {
      throw new BadGatewayException(
        'eduvia-ai SSE stream returned an empty response body.',
      );
    }

    return response.body;
  }

  public async ingestKnowledgeDocument(
    req: IngestKnowledgeDocumentRemoteRequest,
  ): Promise<IngestKnowledgeDocumentRemoteResponse> {
    const path = '/v1/knowledge/ingest';
    const payload = {
      document_id: req.documentId,
      org_id: req.orgId,
      scope: req.scope,
      doc_type: req.docType,
      title: req.title,
      source_uri: req.sourceUri,
      content: req.content,
      content_hash: req.contentHash,
      version: req.version,
    };
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
    });
    headers['Content-Type'] = 'application/json';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    return {
      documentId: String(data.document_id ?? req.documentId),
      chunkCount: Number(data.chunk_count ?? 0),
      status: String(data.status ?? 'indexed'),
      indexName: String(data.index_name ?? 'eduvia_ai_knowledge_v1'),
    };
  }

  public async deleteKnowledgeDocument(params: {
    documentId: string;
    orgId: string | null;
    correlationId: string;
  }): Promise<void> {
    const query = params.orgId
      ? `?org_id=${encodeURIComponent(params.orgId)}`
      : '';
    const path = `/v1/knowledge/${encodeURIComponent(params.documentId)}${query}`;
    const headers = this.authService.signOutboundHeaders({
      method: 'DELETE',
      path,
      body: '',
      correlationId: params.correlationId,
    });
    await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
  }

  public async runVoiceTurn(
    req: RunVoiceTurnRemoteRequest,
  ): Promise<VoiceTurnRemoteResponse> {
    const path = '/v1/voice/turn';
    const payload: Record<string, unknown> = {
      conversation_id: req.conversationId,
      audio_base64: req.audioBase64,
      audio_mime_type: req.audioMimeType,
      filename: req.filename ?? 'utterance.webm',
      synthesize_audio: req.synthesizeAudio ?? true,
      voice_name: req.voiceName ?? 'alloy',
      correlation_id: req.correlationId,
      max_allowed_tier: req.maxAllowedTier ?? 'high',
      metadata: req.metadata ?? {},
    };
    if (req.preloadedContext != null) {
      payload.preloaded_context = req.preloadedContext;
    }
    if (req.permittedTools != null) {
      payload.permitted_tools = req.permittedTools;
    }

    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    const usage = (data.usage ?? {}) as Record<string, any>;
    return {
      conversationId: String(data.conversation_id ?? req.conversationId),
      transcript: String(data.transcript ?? ''),
      sttProvider: String(data.stt_provider ?? 'unknown'),
      assistantMessage: String(data.assistant_message ?? ''),
      citations: Array.isArray(data.citations) ? data.citations : [],
      proposalsCreated: Array.isArray(data.proposals_created)
        ? data.proposals_created
        : [],
      toolExecutionsSummary: Array.isArray(data.tool_executions_summary)
        ? data.tool_executions_summary
        : [],
      audioBase64:
        typeof data.audio_base64 === 'string' ? data.audio_base64 : null,
      audioMimeType:
        typeof data.audio_mime_type === 'string' ? data.audio_mime_type : null,
      ttsProvider:
        typeof data.tts_provider === 'string' ? data.tts_provider : null,
      usage: {
        inputTokens: Number(usage.input_tokens ?? 0),
        outputTokens: Number(usage.output_tokens ?? 0),
        reasoningTokens: Number(usage.reasoning_tokens ?? 0),
        totalTokens: Number(usage.total_tokens ?? 0),
        contextLimit: Number(usage.context_limit ?? 128000),
        estimatedCostUsd: Number(usage.estimated_cost_usd ?? 0),
        latencyMs: Number(usage.latency_ms ?? 0),
      },
      provider: String(data.provider ?? 'unknown'),
      model: String(data.model ?? 'unknown'),
      finishReason: String(data.finish_reason ?? 'stop'),
      outOfScope: Boolean(data.out_of_scope),
      summaryUpdate:
        typeof data.summary_update === 'string' ? data.summary_update : null,
      correlationId: String(data.correlation_id ?? req.correlationId),
    };
  }

  public async dictateChunk(
    req: DictateChunkRemoteRequest,
  ): Promise<DictateChunkRemoteResponse> {
    const path = '/v1/voice/dictate';
    const payload: Record<string, unknown> = {
      session_id: req.sessionId,
      action: req.action,
      audio_base64: req.audioBase64 ?? '',
      audio_mime_type: req.audioMimeType ?? 'audio/webm',
      filename: req.filename ?? 'dictation.webm',
      context_hints: req.contextHints ?? [],
      reset_segment: Boolean(req.resetSegment),
      max_allowed_tier: req.maxAllowedTier ?? 'low',
    };
    if (req.draftPrefix !== undefined) {
      payload.draft_prefix = req.draftPrefix;
    }

    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
      teacherContextToken: req.teacherContextToken,
    });
    headers['Content-Type'] = 'application/json';

    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    return {
      sessionId: String(data.session_id ?? req.sessionId),
      transcript: String(data.transcript ?? ''),
      segmentText: String(data.segment_text ?? ''),
      rawSegment: String(data.raw_segment ?? ''),
      sttProvider: String(data.stt_provider ?? 'unknown'),
      isFinal: Boolean(data.is_final),
    };
  }

  public async recognizeMath(req: {
    strokes?: Array<Record<string, unknown>>;
    imageBase64?: string | null;
    hintText?: string | null;
    correlationId: string;
  }): Promise<{
    recognizedLatex: string;
    category:
      | 'math'
      | 'chemistry'
      | 'physics'
      | 'english'
      | 'diagram'
      | 'unknown';
    canPlotGraph: boolean;
    suggestedOperations: string[];
    confidence: number;
    needsTeacherConfirmation: boolean;
  }> {
    const path = '/v1/math/recognize';
    const payload: Record<string, unknown> = {
      strokes: req.strokes ?? [],
      image_base64: req.imageBase64 ?? null,
      hint_text: req.hintText ?? null,
    };
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
    });
    headers['Content-Type'] = 'application/json';
    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    return {
      recognizedLatex: String(data.recognized_latex ?? ''),
      category: (data.category ?? 'unknown') as
        | 'math'
        | 'chemistry'
        | 'physics'
        | 'english'
        | 'diagram'
        | 'unknown',
      canPlotGraph: Boolean(data.can_plot_graph ?? false),
      suggestedOperations: Array.isArray(data.suggested_operations)
        ? data.suggested_operations.map(String)
        : [],
      confidence: Number(data.confidence ?? 0),
      needsTeacherConfirmation: Boolean(data.needs_teacher_confirmation ?? true),
    };
  }

  public async solveMath(req: {
    expression: string;
    variable?: string;
    operation?:
      | 'solve'
      | 'simplify'
      | 'factor'
      | 'expand'
      | 'differentiate'
      | 'integrate'
      | 'stats';
    displayMode?: 'step_by_step' | 'answer_only';
    correlationId: string;
  }): Promise<{
    originalLatex: string;
    finalAnswerLatex: string;
    steps: Array<{
      stepNumber: number;
      expressionLatex: string;
      ruleApplied: string;
    }>;
    operation: string;
  }> {
    const path = '/v1/math/solve';
    const payload: Record<string, unknown> = {
      expression: req.expression,
      variable: req.variable ?? 'x',
      operation: req.operation ?? 'solve',
      display_mode: req.displayMode ?? 'step_by_step',
    };
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
    });
    headers['Content-Type'] = 'application/json';
    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    const rawSteps = Array.isArray(data.steps) ? data.steps : [];
    return {
      originalLatex: String(data.original_latex ?? req.expression),
      finalAnswerLatex: String(data.final_answer_latex ?? ''),
      steps: rawSteps.map((s: Record<string, any>, idx: number) => ({
        stepNumber: Number(s.step_number ?? idx + 1),
        expressionLatex: String(s.expression_latex ?? ''),
        ruleApplied: String(s.rule_applied ?? ''),
      })),
      operation: String(data.operation ?? req.operation ?? 'solve'),
    };
  }

  public async analyzeGraph(req: {
    expression: string;
    variable?: string;
    xMin?: number;
    xMax?: number;
    yMin?: number;
    yMax?: number;
    tangentAtX?: number | null;
    correlationId: string;
  }): Promise<{
    equationLatex: string;
    normalizedExpression: string;
    xIntercepts: Array<{ x: number; y: number }>;
    yIntercept: { x: number; y: number } | null;
    vertices: Array<{ x: number; y: number }>;
    axisOfSymmetry: string | null;
    derivativeLatex: string;
    tangentEquation: string | null;
    viewport: Record<string, number>;
  }> {
    const path = '/v1/math/analyze-graph';
    const payload: Record<string, unknown> = {
      expression: req.expression,
      variable: req.variable ?? 'x',
      x_min: req.xMin ?? -10,
      x_max: req.xMax ?? 10,
      y_min: req.yMin ?? -10,
      y_max: req.yMax ?? 10,
    };
    if (req.tangentAtX !== undefined && req.tangentAtX !== null) {
      payload.tangent_at_x = req.tangentAtX;
    }
    const headers = this.authService.signOutboundHeaders({
      method: 'POST',
      path,
      body: payload,
      correlationId: req.correlationId,
    });
    headers['Content-Type'] = 'application/json';
    const response = await this.performFetch(
      `${this.baseUrl}${path}`,
      {
        method: 'POST',
        headers,
        body: canonicalJson(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
      path,
    );
    const data = (await response.json()) as Record<string, any>;
    return {
      equationLatex: String(data.equation_latex ?? req.expression),
      normalizedExpression: String(data.normalized_expression ?? req.expression),
      xIntercepts: Array.isArray(data.x_intercepts) ? data.x_intercepts : [],
      yIntercept: data.y_intercept ?? null,
      vertices: Array.isArray(data.vertices) ? data.vertices : [],
      axisOfSymmetry:
        typeof data.axis_of_symmetry === 'string' ? data.axis_of_symmetry : null,
      derivativeLatex: String(data.derivative_latex ?? ''),
      tangentEquation:
        typeof data.tangent_equation === 'string' ? data.tangent_equation : null,
      viewport:
        data.viewport && typeof data.viewport === 'object' ? data.viewport : {},
    };
  }

  private async performFetch(
    url: string,
    init: RequestInit,
    path: string,
  ): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(url, init);
    } catch (error) {
      const err = error as Error;
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        throw new GatewayTimeoutException(
          `Timed out waiting for eduvia-ai at ${path}.`,
        );
      }
      this.logger.error(`Failed calling eduvia-ai ${path}: ${err.message}`);
      throw new BadGatewayException(
        'Eduvia AI service is currently unavailable.',
      );
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      this.logger.warn(
        `eduvia-ai returned HTTP ${response.status} for ${path}: ${text.slice(0, 300)}`,
      );
      throw new BadGatewayException(
        `Eduvia AI service returned HTTP ${response.status}.`,
      );
    }

    return response;
  }
}
