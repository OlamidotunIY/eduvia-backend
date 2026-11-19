export * from './dto/notification.dto';
export * from './get-notifications/get-notifications.query';
export * from './get-notifications/get-notifications.handler';
export * from './get-unread-notification-count/get-unread-notification-count.query';
export * from './get-unread-notification-count/get-unread-notification-count.handler';

import { GetNotificationsHandler } from './get-notifications/get-notifications.handler';
import { GetUnreadNotificationCountHandler } from './get-unread-notification-count/get-unread-notification-count.handler';

export const QueryHandlers = [
  GetNotificationsHandler,
  GetUnreadNotificationCountHandler,
];
