import { IMapper } from '@modules/shared';
import { Injectable } from '@nestjs/common';
import {
  Message,
  MessageId,
  MessageStatus,
  type MessageAttachmentData,
  type MessageReactionsMap,
} from '../../../domain';
import { Message as PrismaMessage, Prisma } from '@generated/prisma/client';

function parseAttachments(raw: Prisma.JsonValue | null | undefined): MessageAttachmentData[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === 'object' && !Array.isArray(item),
  ).map((item, idx) => ({
    id: typeof item['id'] === 'string' ? item['id'] : `att-${idx}`,
    name: typeof item['name'] === 'string' ? item['name'] : 'Attachment',
    size: typeof item['size'] === 'string' ? item['size'] : '',
    mimeType:
      typeof item['mimeType'] === 'string'
        ? item['mimeType']
        : 'application/octet-stream',
    url: typeof item['url'] === 'string' ? item['url'] : '',
  })).filter((att) => att.url.length > 0);
}

function parseReactions(raw: Prisma.JsonValue | null | undefined): MessageReactionsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: MessageReactionsMap = {};
  for (const [emoji, users] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(users)) {
      const validUsers = users.filter((u): u is string => typeof u === 'string');
      if (validUsers.length > 0) {
        result[emoji] = Array.from(new Set(validUsers));
      }
    }
  }
  return result;
}

@Injectable()
export class MessageMapper implements IMapper<Message, PrismaMessage> {
  toDomain(record: PrismaMessage): Message {
    return Message.reconstitute({
      id: MessageId.from(record.id),
      conversationId: record.conversationId,
      senderId: record.senderId,
      content: record.content,
      attachmentUrl: record.attachmentUrl,
      attachments: parseAttachments((record as unknown as { attachments?: Prisma.JsonValue | null }).attachments),
      reactions: parseReactions((record as unknown as { reactions?: Prisma.JsonValue | null }).reactions),
      status: record.status as MessageStatus,
      sentAt: record.sentAt,
      deliveredAt: record.deliveredAt,
      readAt: record.readAt,
    });
  }

  toPersistence(entity: Message): PrismaMessage {
    const attachments = entity.attachments;
    const reactions = entity.reactions;
    return {
      id: entity.id.toString(),
      conversationId: entity.conversationId,
      senderId: entity.senderId,
      content: entity.content,
      attachmentUrl: entity.attachmentUrl,
      attachments: (attachments.length > 0 ? attachments : Prisma.DbNull) as unknown as Prisma.JsonValue,
      reactions: (Object.keys(reactions).length > 0 ? reactions : Prisma.DbNull) as unknown as Prisma.JsonValue,
      status: entity.status,
      sentAt: entity.sentAt,
      deliveredAt: entity.deliveredAt,
      readAt: entity.readAt,
    };
  }
}
