import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  AIConversation as PrismaAIConversation,
  AIMessage as PrismaAIMessage,
} from '@generated/prisma/client';
import {
  AiConversation,
  AiConversationId,
  AiConversationStatus,
  AiInputMode,
  AiMessage,
  AiMessageId,
  AiMessageRole,
} from '../../../domain';

export type PrismaAIConversationWithMessages = PrismaAIConversation & {
  messages?: PrismaAIMessage[];
};

@Injectable()
export class AiConversationMapper
  implements IMapper<AiConversation, PrismaAIConversation>
{
  public toDomain(record: PrismaAIConversationWithMessages): AiConversation {
    const messages = (record.messages ?? []).map((msg) =>
      AiMessage.reconstitute({
        id: AiMessageId.from(msg.id),
        conversationId: msg.conversationId,
        orgId: msg.orgId,
        role: msg.role as AiMessageRole,
        content: msg.content,
        inputMode: msg.inputMode as AiInputMode,
        metadata:
          typeof msg.metadata === 'object' && msg.metadata !== null
            ? (msg.metadata as Record<string, any>)
            : null,
        createdAt: msg.createdAt,
      }),
    );

    return AiConversation.reconstitute({
      id: AiConversationId.from(record.id),
      orgId: record.orgId,
      teacherId: record.teacherId,
      title: record.title,
      status: record.status as AiConversationStatus,
      summary: record.summary,
      lastMessageAt: record.lastMessageAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      messages,
    });
  }

  public toPersistence(entity: AiConversation): PrismaAIConversation {
    return {
      id: entity.id.unpack(),
      orgId: entity.orgId,
      teacherId: entity.teacherId,
      title: entity.title,
      status: entity.status as any,
      summary: entity.summary,
      lastMessageAt: entity.lastMessageAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }
}
