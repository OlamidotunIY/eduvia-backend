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
import { Logger, Optional, UseGuards, UseFilters } from '@nestjs/common';
import { PrismaService, WsJwtGuard, WsExceptionFilter } from '@modules/shared';

@WebSocketGateway({
  namespace: '/board',
  cors: { origin: '*', credentials: true },
})
@UseGuards(WsJwtGuard)
@UseFilters(WsExceptionFilter)
export class BoardGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(BoardGateway.name);

  constructor(
    @Optional() private readonly wsJwtGuard?: WsJwtGuard,
    @Optional() private readonly prisma?: PrismaService,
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
    this.logger.log(`Client ${client.id} connected to /board (User: ${userId})`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Client ${client.id} disconnected from /board`);
  }

  @SubscribeMessage('board:join')
  async handleJoinBoard(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { boardId: string },
  ): Promise<{ status: 'ok' } | { error: string }> {
    const userId = client.auth?.userId || client.auth?.sub;
    if (!userId) {
      return { error: 'Unauthorized' };
    }
    if (!data?.boardId) {
      return { error: 'boardId is required' };
    }

    if (this.prisma) {
      const board = await this.prisma.learningBoard.findUnique({
        where: { id: data.boardId },
        select: { id: true, orgId: true, lessonId: true, mode: true, isLocked: true },
      });
      if (!board) {
        return { error: 'Board not found' };
      }

      const [membership, lesson] = await Promise.all([
        this.prisma.organizationMembership.findFirst({
          where: { orgId: board.orgId, userId, status: 'active' },
          select: { id: true, role: true },
        }),
        this.prisma.lesson.findUnique({
          where: { id: board.lessonId },
          select: {
            classroomId: true,
            teacherId: true,
            coverTeacherId: true,
            classroom: { select: { primaryTeacherId: true } },
          },
        }),
      ]);

      const isOrgAdmin =
        membership?.role === 'OrgOwner' || membership?.role === 'OrgAdmin';
      const isLessonTeacher =
        lesson?.teacherId === userId ||
        lesson?.coverTeacherId === userId ||
        lesson?.classroom?.primaryTeacherId === userId;
      const canManageBoard = isOrgAdmin || isLessonTeacher;

      let isStudent = false;
      if (!canManageBoard && lesson?.classroomId) {
        const directEnrollment = await this.prisma.studentEnrollment.findFirst({
          where: {
            classroomId: lesson.classroomId,
            studentId: userId,
            status: 'active',
          },
          select: { id: true },
        });
        if (directEnrollment) {
          isStudent = true;
        } else {
          // Also allow parent of an enrolled student to view if applicable
          const parentProfile = await this.prisma.parentProfile.findFirst({
            where: { userId },
            select: { id: true },
          });
          const parentIds = parentProfile ? [userId, parentProfile.id] : [userId];
          const childProfiles = await this.prisma.studentProfile.findMany({
            where: { parentId: { in: parentIds } },
            select: { id: true },
          });
          if (childProfiles.length > 0) {
            const childEnrollment = await this.prisma.studentEnrollment.findFirst({
              where: {
                classroomId: lesson.classroomId,
                studentId: { in: childProfiles.map((c) => c.id) },
                status: 'active',
              },
              select: { id: true },
            });
            isStudent = Boolean(childEnrollment);
          }
        }
      }

      if (!canManageBoard && !isStudent) {
        this.logger.warn(
          `Unauthorized board:join attempt by user ${userId} for board ${data.boardId}`,
        );
        return { error: 'Forbidden: not a member of this lesson classroom' };
      }

      client.data = client.data ?? {};
      client.data.boardAccess = client.data.boardAccess ?? {};
      client.data.boardAccess[data.boardId] = {
        canManageBoard,
        isStudent,
        userId,
      };
    }

    const room = `board:${data.boardId}`;
    await client.join(room);

    client.to(room).emit('board:user_joined', {
      boardId: data.boardId,
      userId,
      userType: client.auth?.userType,
      joinedAt: new Date().toISOString(),
    });

    const access = client.data?.boardAccess?.[data.boardId];
    return {
      status: 'ok',
      ...(access
        ? {
            permissions: {
              canManageBoard: Boolean(access.canManageBoard),
              isStudent: Boolean(access.isStudent),
            },
          }
        : {}),
    } as { status: 'ok' };
  }

  private canWriteWorkspace(
    client: Socket,
    boardId: string,
    workspaceKey?: unknown,
  ): boolean {
    const access = client.data?.boardAccess?.[boardId] as
      | { canManageBoard?: boolean; isStudent?: boolean; userId?: string }
      | undefined;
    if (!access) return !this.prisma;
    if (access.canManageBoard) return true;
    if (!access.isStudent || !access.userId) return false;
    if (typeof workspaceKey !== 'string') return false;
    return (
      workspaceKey === `classwork:${access.userId}` ||
      workspaceKey === `assignment:${access.userId}` ||
      workspaceKey.startsWith(`classwork:${access.userId}:`) ||
      workspaceKey.startsWith(`assignment:${access.userId}:`)
    );
  }

  @SubscribeMessage('board:leave')
  handleLeaveBoard(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { boardId: string },
  ): { status: 'ok' } {
    if (data?.boardId) {
      const room = `board:${data.boardId}`;
      client.leave(room);

      const userId = client.auth?.userId || client.auth?.sub;
      client.to(room).emit('board:user_left', {
        boardId: data.boardId,
        userId,
        leftAt: new Date().toISOString(),
      });
    }
    return { status: 'ok' };
  }

  @SubscribeMessage('cursor:move')
  handleCursorMove(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { boardId: string; x: number; y: number },
  ): void {
    if (!data?.boardId) return;

    const room = `board:${data.boardId}`;
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('cursor:moved', {
      userId,
      x: data.x,
      y: data.y,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:stroke')
  handleBoardStroke(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { boardId: string; stroke: Record<string, unknown>; clientOpId?: string },
  ): void {
    if (!data?.boardId || !data?.stroke) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, data.stroke?.workspaceKey)) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:stroke_drawn', {
      boardId: data.boardId,
      userId,
      stroke: data.stroke,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:clear')
  handleBoardClear(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { boardId: string; workspaceKey?: string; clientOpId?: string },
  ): void {
    if (!data?.boardId) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, data.workspaceKey)) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:canvas_cleared', {
      boardId: data.boardId,
      userId,
      workspaceKey: data.workspaceKey,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:surface')
  handleBoardSurface(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { boardId: string; surfaceStyle: string; clientOpId?: string },
  ): void {
    if (!data?.boardId || !data?.surfaceStyle) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, 'shared')) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:surface_changed', {
      boardId: data.boardId,
      userId,
      surfaceStyle: data.surfaceStyle,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:canvas_replace')
  handleBoardCanvasReplace(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      boardId: string;
      strokes: Array<Record<string, unknown>>;
      workspaceKey?: string;
      clientOpId?: string;
    },
  ): void {
    if (!data?.boardId || !Array.isArray(data?.strokes)) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, data.workspaceKey)) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:canvas_replaced', {
      boardId: data.boardId,
      userId,
      strokes: data.strokes,
      workspaceKey: data.workspaceKey,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:object_upsert')
  handleBoardObjectUpsert(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { boardId: string; object: Record<string, unknown>; clientOpId?: string },
  ): void {
    if (!data?.boardId || !data?.object) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, data.object?.workspaceKey)) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:object_upserted', {
      boardId: data.boardId,
      userId,
      object: data.object,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:object_delete')
  handleBoardObjectDelete(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      boardId: string;
      objectId: string;
      workspaceKey?: string;
      clientOpId?: string;
    },
  ): void {
    if (!data?.boardId || !data?.objectId) return;

    const room = `board:${data.boardId}`;
    if (!client.rooms.has(room)) return;
    if (!this.canWriteWorkspace(client, data.boardId, data.workspaceKey)) {
      return;
    }
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:object_deleted', {
      boardId: data.boardId,
      userId,
      objectId: data.objectId,
      workspaceKey: data.workspaceKey,
      clientOpId: data.clientOpId,
      timestamp: Date.now(),
    });
  }

  @SubscribeMessage('board:graph_slider_update')
  handleGraphSliderUpdate(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: { boardId: string; objectId: string; param: string; value: number },
  ): void {
    if (
      !data?.boardId ||
      !data?.objectId ||
      !data?.param ||
      typeof data.value !== 'number'
    ) {
      return;
    }

    const room = `board:${data.boardId}`;
    const userId = client.auth?.userId || client.auth?.sub;

    client.to(room).emit('board:graph_slider_updated', {
      boardId: data.boardId,
      userId,
      objectId: data.objectId,
      param: data.param,
      value: data.value,
      timestamp: Date.now(),
    });
  }

  public broadcastObjectUpserted(
    boardId: string,
    object: Record<string, any>,
  ): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:object_upserted', {
      boardId,
      object,
      timestamp: Date.now(),
    });
  }

  public broadcastObjectDeleted(boardId: string, objectId: string): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:object_deleted', {
      boardId,
      objectId,
      timestamp: Date.now(),
    });
  }

  public broadcastModeChange(boardId: string, mode: string): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:mode_changed', {
      boardId,
      mode,
      updatedAt: new Date().toISOString(),
    });
  }

  public broadcastLockChange(boardId: string, isLocked: boolean): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:lock_changed', {
      boardId,
      isLocked,
      updatedAt: new Date().toISOString(),
    });
  }

  public broadcastSectionAdded(boardId: string, section: any): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:section_added', {
      boardId,
      section,
    });
  }

  public broadcastSectionUpdated(boardId: string, section: any): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:section_updated', {
      boardId,
      section,
    });
  }

  public broadcastSectionRemoved(boardId: string, sectionId: string): void {
    if (!this.server) return;
    this.server.to(`board:${boardId}`).emit('board:section_removed', {
      boardId,
      sectionId,
    });
  }
}
