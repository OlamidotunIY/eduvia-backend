import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, Optional, UseFilters, UseGuards } from '@nestjs/common';
import { WsExceptionFilter, WsJwtGuard } from '@modules/shared';
import { ConversationId, IConversationRepository } from '../../domain';

@WebSocketGateway({
  namespace: '/chat',
  cors: { origin: '*', credentials: true },
})
@UseGuards(WsJwtGuard)
@UseFilters(WsExceptionFilter)
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    @Optional()
    private readonly conversationRepository?: IConversationRepository,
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
    const userId = client.auth?.userId || client.auth?.sub;
    if (userId) {
      await client.join(`user:${userId}`);
    }
    this.logger.log(`Client ${client.id} connected to /chat (User: ${userId})`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client ${client.id} disconnected from /chat`);
  }

  @SubscribeMessage('chat:join')
  async handleJoinConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ): Promise<{ status: 'ok' } | { error: string }> {
    if (!data?.conversationId) {
      return { error: 'conversationId is required' };
    }

    const userId = client.auth?.userId || client.auth?.sub;
    if (this.conversationRepository && userId) {
      const conversation = await this.conversationRepository.findById(
        ConversationId.from(data.conversationId),
      );
      if (!conversation || !conversation.participants.includes(userId)) {
        return { error: 'Forbidden: you are not a participant of this conversation' };
      }
    }

    client.join(`conversation:${data.conversationId}`);
    return { status: 'ok' };
  }

  @SubscribeMessage('chat:leave')
  handleLeaveConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string },
  ): { status: 'ok' } {
    if (data?.conversationId) {
      client.leave(`conversation:${data.conversationId}`);
    }
    return { status: 'ok' };
  }

  @SubscribeMessage('chat:typing')
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { conversationId: string; isTyping: boolean },
  ): void {
    if (!data?.conversationId) return;

    const room = `conversation:${data.conversationId}`;
    if (client.rooms && !client.rooms.has(room)) {
      return;
    }

    const userId = client.auth?.userId || client.auth?.sub;
    client.to(room).emit('chat:user_typing', {
      conversationId: data.conversationId,
      userId,
      isTyping: data.isTyping,
    });
  }

  public broadcastMessage(
    conversationId: string,
    message: Record<string, any>,
  ): void {
    if (!this.server) return;
    this.server
      .to(`conversation:${conversationId}`)
      .emit('chat:new_message', message);
  }

  public broadcastMessageReaction(
    conversationId: string,
    payload: {
      conversationId: string;
      messageId: string;
      reactions: Record<string, string[]>;
    },
  ): void {
    if (!this.server) return;
    this.server
      .to(`conversation:${conversationId}`)
      .emit('chat:message_reaction', payload);
  }

  public broadcastMessageStatus(
    conversationId: string,
    payload: {
      conversationId: string;
      messageIds: string[];
      status: 'delivered' | 'read';
      updatedAt: Date | string;
    },
  ): void {
    if (!this.server) return;
    this.server
      .to(`conversation:${conversationId}`)
      .emit('chat:message_status', payload);
  }

  public sendDirectMessage(
    recipientUserId: string,
    message: Record<string, any>,
  ): void {
    if (!this.server) return;
    this.server.to(`user:${recipientUserId}`).emit('chat:direct_message', message);
  }
}
