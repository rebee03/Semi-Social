import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { env } from '../config/env';
import { AppError } from '../utils/http';
import { type AuthUser, verifyAccessToken, verifyFaceAccessToken } from '../utils/jwt';

export interface TokenVerifier {
  verify(token: string): Promise<AuthUser>;
}

class LocalJwtTokenVerifier implements TokenVerifier {
  async verify(token: string): Promise<AuthUser> {
    return verifyAccessToken(token);
  }
}

class CognitoTokenVerifier implements TokenVerifier {
  private verifier = CognitoJwtVerifier.create({
    userPoolId: env.COGNITO_USER_POOL_ID as string,
    tokenUse: 'id',
    clientId: env.COGNITO_CLIENT_ID as string
  });

  async verify(token: string): Promise<AuthUser> {
    try {
      return verifyFaceAccessToken(token);
    } catch {
      try {
        const payload = await this.verifier.verify(token);
        return {
          id: payload.sub,
          username: String(payload['cognito:username'] ?? payload.email ?? ''),
          email: String(payload.email ?? '')
        };
      } catch {
        throw new AppError(401, 'Token invalido o expirado', 'TOKEN_VERIFIER_FAILED');
      }
    }
  }
}

export function getTokenVerifier(): TokenVerifier {
  return env.AUTH_TOKEN_PROVIDER === "local-jwt"
    ? new LocalJwtTokenVerifier()
    : new CognitoTokenVerifier();
}

export function bearerToken(header: string | undefined): string {
  if (!header?.startsWith("Bearer ")) {
    throw new AppError(401, "Se requiere un token Bearer", "AUTH_REQUIRED");
  }

  return header.slice("Bearer ".length);
}
