import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  Optional,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  CurrentUser,
  IOrganizationQueryPort,
  PrismaService,
  type CurrentUserPayload,
} from '@modules/shared';
import { ConversationsService } from '../services/conversations.service';
import {
  CreateConversationDto,
  SendMessageDto,
  ToggleMessageReactionDto,
} from '../dto';
import { ConversationType } from '../../domain';

@Controller('conversations')
@UseGuards(AuthGuard)
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    @Optional()
    @Inject(IOrganizationQueryPort)
    private readonly orgQueryPort?: IOrganizationQueryPort,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  @Get('contacts')
  async listContacts(
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
  ) {
    const userId = user.userId ?? (user as any).id;
    const userType = user.userType ?? (user as any).type;
    return this.conversationsService.listContacts(userId, userType, orgId);
  }

  @Get()
  async listConversations(
    @CurrentUser() user: CurrentUserPayload,
    @Query('orgId') orgId?: string,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.getUserConversations(userId, orgId);
  }

  @Post()
  async createConversation(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: CreateConversationDto,
  ) {
    const userId = user.userId ?? (user as any).id;
    const userType = user.userType ?? (user as any).type;

    // Enforce messaging rule: teachers cannot directly message parents
    if (userType === 'teacher' && (dto.type === ConversationType.parent_admin || dto.parentId)) {
      throw new ForbiddenException(
        'Teachers are not permitted to directly message parents from the platform. Communication is restricted to students or classroom chatrooms.',
      );
    }

    if (dto.orgId && this.orgQueryPort) {
      const isMember = await this.orgQueryPort.isMember(dto.orgId, userId);
      if (!isMember) {
        let allowed = false;
        if (userType === 'parent' && this.prisma) {
          const parent = await this.prisma.parentProfile.findUnique({
            where: { userId },
            select: { id: true },
          });
          if (parent) {
            const link = await this.prisma.parentOrganizationLink.findUnique({
              where: {
                parentProfileId_orgId: {
                  parentProfileId: parent.id,
                  orgId: dto.orgId,
                },
              },
              select: { status: true },
            });
            allowed = link?.status === 'active';
          }
        } else if (userType === 'student' && this.prisma) {
          const enrollment = await this.prisma.studentEnrollment.findFirst({
            where: { orgId: dto.orgId, studentId: userId, status: 'active' },
            select: { id: true },
          });
          allowed = Boolean(enrollment);
        }
        if (!allowed) {
          throw new ForbiddenException(
            'You must belong to this organization to start a conversation',
          );
        }
      }
    }

    return this.conversationsService.createConversation(userId, dto);
  }

  @Get(':id')
  async getConversationDetail(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.getConversationDetail(id, userId);
  }

  @Post(':id/messages')
  async sendMessage(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: SendMessageDto,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.sendMessage(id, userId, dto);
  }

  @Post(':id/messages/:messageId/reactions')
  async toggleReaction(
    @Param('id') id: string,
    @Param('messageId') messageId: string,
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: ToggleMessageReactionDto,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.toggleMessageReaction(
      id,
      messageId,
      userId,
      dto,
    );
  }

  @Post(':id/delivered')
  async markDelivered(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.markMessagesStatus(id, userId, 'delivered');
  }

  @Post(':id/read')
  async markRead(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.markMessagesStatus(id, userId, 'read');
  }

  @Post(':id/close')
  async closeConversation(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.closeConversation(id, userId);
  }

  @Post(':id/reopen')
  async reopenConversation(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    const userId = user.userId ?? (user as any).id;
    return this.conversationsService.reopenConversation(id, userId);
  }
}
