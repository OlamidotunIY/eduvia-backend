// Command handlers
export { CreateAuthAccountHandler } from './commands/create-auth-account/create-auth-account.handler';
export { CreateAuthAccountCommand } from './commands/create-auth-account/create-auth-account.command';
export type {
  CreateAuthAccountPayload,
  CreateAuthAccountResult,
} from './commands/create-auth-account/create-auth-account.result';

export { CompleteVerificationHandler } from './commands/complete-verification/complete-verification.handler';
export { CompleteVerificationCommand } from './commands/complete-verification/complete-verification.command';

export { ChangePasswordHandler } from './commands/change-password/change-password.handler';
export { ChangePasswordCommand } from './commands/change-password/change-password.command';

export { LoginHandler } from './commands/login/login.handler';
export { LoginCommand } from './commands/login/login.command';
export type { AuthTokensResult } from './commands/login/login.result';

export { RefreshSessionHandler } from './commands/refresh-session/refresh-session.handler';
export { RefreshSessionCommand } from './commands/refresh-session/refresh-session.command';
export type { RefreshSessionPayload } from './commands/refresh-session/refresh-session.command';
export type { RefreshSessionResult } from './commands/refresh-session/refresh-session.result';

export { RevokeAllSessionsHandler } from './commands/revoke-all-sessions/revoke-all-sessions.handler';
export { RevokeAllSessionCommand } from './commands/revoke-all-sessions/rekove-all-sessions.command';

export { LogoutHandler } from './commands/logout/logout.handler';
export { LogoutCommand } from './commands/logout/logout.command';
export type { LogoutPayload } from './commands/logout/logout.result';

export { ResendOtpHandler } from './commands/resend-otp/resend-otp.handler';
export { ResendOtpCommand } from './commands/resend-otp/resend-otp.command';

export { RequestPasswordResetHandler } from './commands/request-password-reset/request-password-reset.handler';
export { RequestPasswordResetCommand } from './commands/request-password-reset/request-password-reset.command';

export { StartGoogleOAuthCommand } from './commands/start-google-oauth/start-google-oauth.command';
export { StartGoogleOAuthHandler } from './commands/start-google-oauth/start-google-oauth.handler';
export type { StartGoogleOAuthResult } from './commands/start-google-oauth/start-google-oauth.result';

export { CompleteGoogleOAuthCommand } from './commands/complete-google-oauth/complete-google-oauth.command';
export { CompleteGoogleOAuthHandler } from './commands/complete-google-oauth/complete-google-oauth.handler';
export type { CompleteGoogleOAuthResult } from './commands/complete-google-oauth/complete-google-oauth.result';

export { ExchangeGoogleOAuthCommand } from './commands/exchange-google-oauth/exchange-google-oauth.command';
export { ExchangeGoogleOAuthHandler } from './commands/exchange-google-oauth/exchange-google-oauth.handler';
export type { ExchangeGoogleOAuthResult } from './commands/exchange-google-oauth/exchange-google-oauth.result';

export * from './commands/authenticate-google-native';

export * from './commands/start-email-registration';
export * from './commands/finalize-registration';
export * from './commands/create-credentials-account';

export * from './queries';
export {
  InviteRoleResolverService,
  type InviteKind,
  type ResolvedInvitedUserType,
} from './services/invite-role-resolver.service';
