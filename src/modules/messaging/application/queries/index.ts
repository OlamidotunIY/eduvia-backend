export * from './dto/conversation.dto';
export * from './get-user-conversations/get-user-conversations.query';
export * from './get-user-conversations/get-user-conversations.handler';
export * from './get-conversation-detail/get-conversation-detail.query';
export * from './get-conversation-detail/get-conversation-detail.handler';

import { GetUserConversationsHandler } from './get-user-conversations/get-user-conversations.handler';
import { GetConversationDetailHandler } from './get-conversation-detail/get-conversation-detail.handler';

export const QueryHandlers = [
  GetUserConversationsHandler,
  GetConversationDetailHandler,
];
