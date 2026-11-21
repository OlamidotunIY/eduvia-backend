export * from './create-notification/create-notification.command';
export * from './create-notification/create-notification.handler';
export * from './mark-notification-read/mark-notification-read.command';
export * from './mark-notification-read/mark-notification-read.handler';
export * from './mark-all-notifications-read/mark-all-notifications-read.command';
export * from './mark-all-notifications-read/mark-all-notifications-read.handler';
export * from './register-device-token/register-device-token.command';
export * from './register-device-token/register-device-token.handler';
export * from './remove-device-token/remove-device-token.command';
export * from './remove-device-token/remove-device-token.handler';
export * from './dispatch-notification/dispatch-notification.command';
export * from './dispatch-notification/dispatch-notification.handler';

import { CreateNotificationHandler } from './create-notification/create-notification.handler';
import { MarkNotificationReadHandler } from './mark-notification-read/mark-notification-read.handler';
import { MarkAllNotificationsReadHandler } from './mark-all-notifications-read/mark-all-notifications-read.handler';
import { RegisterDeviceTokenHandler } from './register-device-token/register-device-token.handler';
import { RemoveDeviceTokenHandler } from './remove-device-token/remove-device-token.handler';
import { DispatchNotificationHandler } from './dispatch-notification/dispatch-notification.handler';

export const CommandHandlers = [
  CreateNotificationHandler,
  MarkNotificationReadHandler,
  MarkAllNotificationsReadHandler,
  RegisterDeviceTokenHandler,
  RemoveDeviceTokenHandler,
  DispatchNotificationHandler,
];
