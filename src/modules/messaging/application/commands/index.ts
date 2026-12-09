export * from './create-conversation/create-conversation.command';
export * from './create-conversation/create-conversation.handler';
export * from './send-message/send-message.command';
export * from './send-message/send-message.handler';
export * from './toggle-message-reaction/toggle-message-reaction.command';
export * from './toggle-message-reaction/toggle-message-reaction.handler';
export * from './mark-messages-status/mark-messages-status.command';
export * from './mark-messages-status/mark-messages-status.handler';
export * from './close-conversation/close-conversation.command';
export * from './close-conversation/close-conversation.handler';
export * from './reopen-conversation/reopen-conversation.command';
export * from './reopen-conversation/reopen-conversation.handler';
export * from './sync-classroom-conversation/sync-classroom-conversation.command';
export * from './sync-classroom-conversation/sync-classroom-conversation.handler';

import { CreateConversationHandler } from './create-conversation/create-conversation.handler';
import { SendMessageHandler } from './send-message/send-message.handler';
import { ToggleMessageReactionHandler } from './toggle-message-reaction/toggle-message-reaction.handler';
import { MarkMessagesStatusHandler } from './mark-messages-status/mark-messages-status.handler';
import { CloseConversationHandler } from './close-conversation/close-conversation.handler';
import { ReopenConversationHandler } from './reopen-conversation/reopen-conversation.handler';
import { SyncClassroomConversationHandler } from './sync-classroom-conversation/sync-classroom-conversation.handler';

export const CommandHandlers = [
  CreateConversationHandler,
  SendMessageHandler,
  ToggleMessageReactionHandler,
  MarkMessagesStatusHandler,
  CloseConversationHandler,
  ReopenConversationHandler,
  SyncClassroomConversationHandler,
];
