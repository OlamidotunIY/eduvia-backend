export interface StartEmailRegistrationPayload {
  email: string;
  passwordRaw: string;
  firstName: string;
  lastName: string;
  timezone: string | undefined;
  inviteToken?: string;
  inviteKind?: 'organization' | 'parent';
  correlationId: string;
}

export interface StartEmailRegistrationResult {
  registrationRequestId: string;
  registrationContinuation: string;
}
