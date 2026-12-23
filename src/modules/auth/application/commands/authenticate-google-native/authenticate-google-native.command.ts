import { Command } from '@nestjs/cqrs';
import type { GoogleOAuthIntent } from '../../../domain';
import type { AuthenticateGoogleNativeResult } from './authenticate-google-native.result';

export class AuthenticateGoogleNativeCommand extends Command<AuthenticateGoogleNativeResult> {
  constructor(
    public readonly payload: {
      idToken: string;
      intent?: GoogleOAuthIntent;
      inviteToken?: string;
      inviteKind?: 'organization' | 'parent';
      ipAddress: string;
      userAgent: string;
      deviceId?: string;
      deviceName?: string;
      correlationId: string;
    },
  ) {
    super();
  }
}
