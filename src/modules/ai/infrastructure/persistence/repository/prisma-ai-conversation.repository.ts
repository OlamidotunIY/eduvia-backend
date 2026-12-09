import { PrismaBaseRepository, PrismaService } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIConversation as PrismaAIConversation,
  Prisma,
} from '@generated/prisma/client';
import {
  AiConversation,
  AiConversationId,
  AiConversationStatus,
  AiMessage,
  FindAiConversationsOptions,
  IAiConversationRepository,
} from '../../../domain';
import { AiConversationMapper } from '../mappers/ai-conversation.mapper';

@Injectable()
export class PrismaAiConversationRepository
  extends PrismaBaseRepository<
    AiConversationId,
    AiConversation,
    PrismaAIConversation
  >
  implements IAiConversationRepository
{
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly conversationMapper: AiConversationMapper,
  ) {
    super(prisma, conversationMapper);
  }

  protected get delegate(): any {
    return this.prisma.aIConversation;
  }

  public override async findById(
    id: AiConversationId | string,
  ): Promise<AiConversation | null> {
    const rawId = typeof id === 'string' ? id : id.unpack();
    const record = await this.prisma.aIConversation.findUnique({
      where: { id: rawId },
    });
    return record ? this.conversationMapper.toDomain(record) : null;
  }

  public async findByIdWithMessages(
    id: AiConversationId | string,
    messageLimit = 50,
  ): Promise<AiConversation | null> {
    const rawId = typeof id === 'string' ? id : id.unpack();
    const record = await this.prisma.aIConversation.findUnique({
      where: { id: rawId },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: messageLimit,
        },
      },
    });
    if (!record) {
      return null;
    }
    record.messages.reverse();
    return this.conversationMapper.toDomain(record);
  }

  public async findByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    options?: FindAiConversationsOptions,
  ): Promise<AiConversation[]> {
    const where: Prisma.AIConversationWhereInput = {
      orgId,
      teacherId,
    };
    if (options?.status) {
      where.status = options.status as any;
    }

    const records = await this.prisma.aIConversation.findMany({
      where,
      orderBy: [{ lastMessageAt: 'desc' }, { updatedAt: 'desc' }],
      take: options?.limit ?? 20,
      skip: options?.offset ?? 0,
    });
    return records.map((record) => this.conversationMapper.toDomain(record));
  }

  public async countByTeacherAndOrg(
    orgId: string,
    teacherId: string,
    status?: AiConversationStatus,
  ): Promise<number> {
    return this.prisma.aIConversation.count({
      where: {
        orgId,
        teacherId,
        ...(status ? { status: status as any } : {}),
      },
    });
  }

  public override async save(entity: AiConversation): Promise<void> {
    const data = this.conversationMapper.toPersistence(entity);
    await this.prisma.aIConversation.upsert({
      where: { id: data.id },
      create: {
        id: data.id,
        orgId: data.orgId,
        teacherId: data.teacherId,
        title: data.title,
        status: data.status,
        summary: data.summary,
        lastMessageAt: data.lastMessageAt,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      },
      update: {
        title: data.title,
        status: data.status,
        summary: data.summary,
        lastMessageAt: data.lastMessageAt,
        updatedAt: data.updatedAt,
      },
    });
  }

  public async saveWithNewMessages(
    conversation: AiConversation,
    newMessages: AiMessage[],
  ): Promise<void> {
    const data = this.conversationMapper.toPersistence(conversation);
    await this.prisma.$transaction(async (tx) => {
      await tx.aIConversation.upsert({
        where: { id: data.id },
        create: {
          id: data.id,
          orgId: data.orgId,
          teacherId: data.teacherId,
          title: data.title,
          status: data.status,
          summary: data.summary,
          lastMessageAt: data.lastMessageAt,
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        },
        update: {
          title: data.title,
          status: data.status,
          summary: data.summary,
          lastMessageAt: data.lastMessageAt,
          updatedAt: data.updatedAt,
        },
      });

      if (newMessages.length > 0) {
        await tx.aIMessage.createMany({
          data: newMessages.map((msg) => ({
            id: msg.id.unpack(),
            conversationId: msg.conversationId,
            orgId: msg.orgId,
            role: msg.role as any,
            content: msg.content,
            inputMode: msg.inputMode as any,
            metadata: msg.metadata
              ? (msg.metadata as Prisma.InputJsonValue)
              : Prisma.JsonNull,
            createdAt: msg.createdAt,
          })),
        });
      }
    });
  }

  public override async delete(id: AiConversationId | string): Promise<void> {
    const rawId = typeof id === 'string' ? id : id.unpack();
    await this.prisma.aIConversation.delete({
      where: { id: rawId },
    });
  }
}
