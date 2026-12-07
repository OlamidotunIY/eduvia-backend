import { Logger, Optional, UseFilters, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { WsExceptionFilter, WsJwtGuard } from '@modules/shared';
import {
  AiServiceAuthService,
  EduviaAiClientService,
} from '../../infrastructure/services';

interface DictateStartPayload {
  sessionId?: string;
  orgId: string;
  draftPrefix?: string;
  contextHints?: string[];
  audioMimeType?: string;
}

interface DictateChunkPayload {
  sessionId: string;
  audioBase64?: string;
  audioMimeType?: string;
  resetSegment?: boolean;
}

interface DictateStopPayload {
  sessionId: string;
  audioBase64?: string;
  audioMimeType?: string;
}

interface DictateCancelPayload {
  sessionId: string;
}

interface ActiveDictationSession {
  sessionId: string;
  orgId: string;
  teacherId: string;
  teacherContextToken: string;
  draftPrefix: string;
  contextHints: string[];
  audioMimeType: string;
  pendingChunks: Buffer[];
  pendingReset: boolean;
  pendingStop: boolean;
  inFlight: boolean;
  stopped: boolean;
  consecutiveErrors?: number;
}

@WebSocketGateway({
  namespace: '/ai-dictation',
  cors: { origin: '*', credentials: true },
})
@UseGuards(WsJwtGuard)
@UseFilters(WsExceptionFilter)
export class AiDictationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(AiDictationGateway.name);
  private readonly sessionsByClient = new Map<
    string,
    Map<string, ActiveDictationSession>
  >();

  constructor(
    private readonly aiClient: EduviaAiClientService,
    private readonly aiServiceAuth: AiServiceAuthService,
    @Optional()
    private readonly wsJwtGuard?: WsJwtGuard,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    if (this.wsJwtGuard) {
      try {
        await this.wsJwtGuard.authenticate(client);
      } catch {
        client.disconnect(true);
        return;
      }
    }
    this.sessionsByClient.set(client.id, new Map());
  }

  handleDisconnect(client: Socket): void {
    const clientSessions = this.sessionsByClient.get(client.id);
    this.sessionsByClient.delete(client.id);
    if (!clientSessions) return;

    for (const session of clientSessions.values()) {
      session.stopped = true;
      void this.aiClient
        .dictateChunk({
          sessionId: session.sessionId,
          action: 'cancel',
          correlationId: uuidv4(),
          teacherContextToken: session.teacherContextToken,
        })
        .catch(() => undefined);
    }
  }

  private getClientSessions(
    clientId: string,
  ): Map<string, ActiveDictationSession> {
    let map = this.sessionsByClient.get(clientId);
    if (!map) {
      map = new Map();
      this.sessionsByClient.set(clientId, map);
    }
    return map;
  }

  @SubscribeMessage('ai:dictate:start')
  handleStart(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DictateStartPayload,
  ): void {
    const teacherId = String(client.auth?.userId || client.auth?.sub || '');
    const orgId = String(payload?.orgId || client.auth?.orgId || '');
    if (!teacherId || !orgId) {
      client.emit('ai:dictate:error', {
        sessionId: payload?.sessionId ?? null,
        message: 'Authentication and organization context are required.',
      });
      return;
    }

    const sessionId = payload.sessionId || uuidv4();
    const teacherContextToken = this.aiServiceAuth.mintTeacherContextToken({
      teacherId,
      orgId,
      conversationId: sessionId,
      sessionId,
      permissionsSnapshot: ['ai:assistant:use'],
      billingTier: 'free',
      ttlSeconds: 900,
    });

    const session: ActiveDictationSession = {
      sessionId,
      orgId,
      teacherId,
      teacherContextToken,
      draftPrefix: payload.draftPrefix ?? '',
      contextHints: Array.isArray(payload.contextHints)
        ? payload.contextHints
        : [],
      audioMimeType: payload.audioMimeType || 'audio/webm',
      pendingChunks: [],
      pendingReset: false,
      pendingStop: false,
      inFlight: false,
      stopped: false,
    };

    this.getClientSessions(client.id).set(sessionId, session);
    client.emit('ai:dictate:started', { sessionId });
  }

  @SubscribeMessage('ai:dictate:chunk')
  handleChunk(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DictateChunkPayload,
  ): void {
    const session = this.getClientSessions(client.id).get(payload?.sessionId);
    if (!session || session.stopped) return;

    if (payload.audioMimeType) {
      session.audioMimeType = payload.audioMimeType;
    }
    if (payload.resetSegment) {
      session.pendingReset = true;
    }
    if (payload.audioBase64) {
      session.pendingChunks.push(Buffer.from(payload.audioBase64, 'base64'));
    }

    void this.flushSessionQueue(client, session);
  }

  @SubscribeMessage('ai:dictate:stop')
  handleStop(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DictateStopPayload,
  ): void {
    const session = this.getClientSessions(client.id).get(payload?.sessionId);
    if (!session || session.stopped) return;

    if (payload.audioMimeType) {
      session.audioMimeType = payload.audioMimeType;
    }
    if (payload.audioBase64) {
      session.pendingChunks.push(Buffer.from(payload.audioBase64, 'base64'));
    }
    session.pendingStop = true;

    void this.flushSessionQueue(client, session);
  }

  @SubscribeMessage('ai:dictate:cancel')
  handleCancel(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: DictateCancelPayload,
  ): void {
    const sessions = this.getClientSessions(client.id);
    const session = sessions.get(payload?.sessionId);
    if (!session) return;

    session.stopped = true;
    sessions.delete(session.sessionId);
    void this.aiClient
      .dictateChunk({
        sessionId: session.sessionId,
        action: 'cancel',
        correlationId: uuidv4(),
        teacherContextToken: session.teacherContextToken,
      })
      .catch(() => undefined);
  }

  private async flushSessionQueue(
    client: Socket,
    session: ActiveDictationSession,
  ): Promise<void> {
    if (session.inFlight || session.stopped) return;
    session.inFlight = true;
    let flushingStop = false;

    try {
      while (
        !session.stopped &&
        (session.pendingChunks.length > 0 ||
          session.pendingReset ||
          session.pendingStop)
      ) {
        const chunkBuffer =
          session.pendingChunks.length > 0
            ? Buffer.concat(session.pendingChunks)
            : Buffer.alloc(0);
        session.pendingChunks = [];

        const resetSegment = session.pendingReset;
        session.pendingReset = false;

        const isStop = session.pendingStop;
        flushingStop = isStop;
        if (isStop) {
          session.pendingStop = false;
        }

        const result = await this.aiClient.dictateChunk({
          sessionId: session.sessionId,
          action: isStop ? 'final' : 'chunk',
          audioBase64:
            chunkBuffer.length > 0 ? chunkBuffer.toString('base64') : '',
          audioMimeType: session.audioMimeType,
          draftPrefix: session.draftPrefix,
          contextHints: session.contextHints,
          resetSegment,
          correlationId: uuidv4(),
          teacherContextToken: session.teacherContextToken,
        });
        session.consecutiveErrors = 0;

        client.emit('ai:dictate:update', {
          sessionId: result.sessionId,
          transcript: result.transcript,
          segmentText: result.segmentText,
          rawSegment: result.rawSegment,
          isFinal: result.isFinal,
        });

        if (isStop || result.isFinal) {
          session.stopped = true;
          this.getClientSessions(client.id).delete(session.sessionId);
          break;
        }
      }
    } catch (error) {
      session.consecutiveErrors = (session.consecutiveErrors ?? 0) + 1;
      this.logger.warn(
        `Dictation flush error (${session.consecutiveErrors}/3) for session ${session.sessionId}: ${(error as Error).message}`,
      );
      if (flushingStop || session.pendingStop || session.consecutiveErrors >= 3) {
        client.emit('ai:dictate:error', {
          sessionId: session.sessionId,
          message: 'Voice transcription failed.',
        });
      }
    } finally {
      session.inFlight = false;
    }
  }
}
