export const AuthPatterns = {
  health: 'auth.health',
  getSession: 'auth.session.get',
} as const;

export interface ForwardedHeaders {
  cookie?: string;
  authorization?: string;
}

export interface GetSessionRequest {
  headers: ForwardedHeaders;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
}

export interface AuthSession {
  user: AuthUser;
  session: {
    id: string;
    userId: string;
    expiresAt: string;
  };
}

export type GetSessionResponse = AuthSession | null;
