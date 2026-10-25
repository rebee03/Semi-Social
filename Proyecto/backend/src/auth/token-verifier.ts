import { env } from '../config/env';
import { AppError } from '../utils/http';
import { type AuthUser, verifyAccessToken } from '../utils/jwt';

export interface TokenVerifier {
  verify(token: string): Promise<AuthUser>;
}

class LocalJwtTokenVerifier implements TokenVerifier {
  async verify(token: string): Promise<AuthUser> {
    return verifyAccessToken(token);
  }
}

class PendingCognitoTokenVerifier implements TokenVerifier {
  async verify(_token: string): Promise<AuthUser> {
    throw new AppError(
      401,
      'La validacion de tokens de Cognito aun no esta configurada',
      'COGNITO_VERIFIER_NOT_CONFIGURED'
    );
  }
}

export function getTokenVerifier(): TokenVerifier {
  return env.AUTH_TOKEN_PROVIDER === 'local-jwt'
    ? new LocalJwtTokenVerifier()
    : new PendingCognitoTokenVerifier();
}

export function bearerToken(header: string | undefined): string {
  if (!header?.startsWith('Bearer ')) {
    throw new AppError(401, 'Se requiere un token Bearer', 'AUTH_REQUIRED');
  }

  return header.slice('Bearer '.length);
}
