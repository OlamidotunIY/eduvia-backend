export enum GoogleOAuthIntent {
  LOGIN = 'login',
  SIGNUP = 'signup',
}

export class GoogleOAuthState {
  private constructor(
    public readonly codeVerifier: string,
    public readonly intent: GoogleOAuthIntent,
    public readonly returnPath: string,
    public readonly inviteToken?: string,
    public readonly inviteKind?: 'organization' | 'parent',
  ) {}

  static create(params: {
    codeVerifier: string;
    intent: GoogleOAuthIntent;
    returnPath: string;
    inviteToken?: string;
    inviteKind?: 'organization' | 'parent';
  }): GoogleOAuthState {
    return new GoogleOAuthState(
      params.codeVerifier,
      params.intent,
      params.returnPath,
      params.inviteToken,
      params.inviteKind,
    );
  }

  static deserialize(value: string): GoogleOAuthState | null {
    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      if (
        typeof parsed.codeVerifier !== 'string' ||
        typeof parsed.returnPath !== 'string' ||
        (parsed.intent !== GoogleOAuthIntent.LOGIN &&
          parsed.intent !== GoogleOAuthIntent.SIGNUP)
      ) {
        return null;
      }
      return GoogleOAuthState.create({
        codeVerifier: parsed.codeVerifier,
        intent: parsed.intent,
        returnPath: parsed.returnPath,
        inviteToken:
          typeof parsed.inviteToken === 'string'
            ? parsed.inviteToken
            : undefined,
        inviteKind:
          parsed.inviteKind === 'organization' ||
          parsed.inviteKind === 'parent'
            ? parsed.inviteKind
            : undefined,
      });
    } catch {
      return null;
    }
  }

  serialize(): string {
    return JSON.stringify({
      codeVerifier: this.codeVerifier,
      intent: this.intent,
      returnPath: this.returnPath,
      ...(this.inviteToken ? { inviteToken: this.inviteToken } : {}),
      ...(this.inviteKind ? { inviteKind: this.inviteKind } : {}),
    });
  }
}
