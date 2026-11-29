import {
  Conversation,
  Message,
  type MessageAttachmentData,
  type MessageReactionsMap,
} from '../../../domain';

export class MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  attachmentUrl: string | null;
  attachments: MessageAttachmentData[];
  reactions: MessageReactionsMap;
  status: string;
  sentAt: string;
  deliveredAt: string | null;
  readAt: string | null;

  public static fromDomain(entity: Message): MessageDto {
    const dto = new MessageDto();
    dto.id = entity.id.toString();
    dto.conversationId = entity.conversationId;
    dto.senderId = entity.senderId;
    dto.content = entity.content;
    dto.attachmentUrl = entity.attachmentUrl;
    dto.attachments = entity.attachments;
    dto.reactions = entity.reactions;
    dto.status = entity.status;
    dto.sentAt = entity.sentAt.toISOString();
    dto.deliveredAt = entity.deliveredAt ? entity.deliveredAt.toISOString() : null;
    dto.readAt = entity.readAt ? entity.readAt.toISOString() : null;
    return dto;
  }
}

export class ConversationSummaryDto {
  id: string;
  orgId: string;
  type: string;
  participants: string[];
  studentId: string | null;
  parentId: string | null;
  classroomId: string | null;
  subject: string | null;
  status: string;
  lastMessage: string | null;
  lastMessageSenderId: string | null;
  unreadCount: number;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;

  public static fromDomain(
    entity: Conversation,
    currentUserId?: string,
  ): ConversationSummaryDto {
    const dto = new ConversationSummaryDto();
    const last =
      entity.messages.length > 0
        ? entity.messages[entity.messages.length - 1]
        : null;
    dto.id = entity.id.toString();
    dto.orgId = entity.orgId;
    dto.type = entity.type;
    dto.participants = entity.participants;
    dto.studentId = entity.studentId;
    dto.parentId = entity.parentId;
    dto.classroomId = entity.classroomId;
    dto.subject = entity.subject;
    dto.status = entity.status;
    dto.lastMessage = last ? last.content : null;
    dto.lastMessageSenderId = last ? last.senderId : null;
    dto.unreadCount = currentUserId
      ? entity.messages.filter(
          (m) => m.senderId !== currentUserId && !m.readAt && m.status !== 'read',
        ).length
      : 0;
    dto.lastMessageAt = entity.lastMessageAt
      ? entity.lastMessageAt.toISOString()
      : last
        ? last.sentAt.toISOString()
        : null;
    dto.createdAt = entity.createdAt.toISOString();
    dto.updatedAt = entity.updatedAt.toISOString();
    return dto;
  }
}

export class ConversationDetailDto extends ConversationSummaryDto {
  messages: MessageDto[];

  public static override fromDomain(entity: Conversation): ConversationDetailDto {
    const base = ConversationSummaryDto.fromDomain(entity);
    const dto = new ConversationDetailDto();
    Object.assign(dto, base);
    dto.messages = entity.messages.map((m) => MessageDto.fromDomain(m));
    return dto;
  }
}
