import type { MessageAttachmentData } from '../../../domain';

export class SendMessageDto {
  content: string;
  attachmentUrl?: string | null;
  attachments?: MessageAttachmentData[];
}

export class ToggleMessageReactionDto {
  emoji: string;
}
