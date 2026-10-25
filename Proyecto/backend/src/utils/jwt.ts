import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './http';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

export function createAccessToken(user: AuthUser): string {
  return jwt.sign(
    { username: user.username, email: user.email },
    env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn']
    }
  );
}

export function verifyAccessToken(token: string): AuthUser {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);

    if (typeof payload === 'string' || !payload.sub) {
      throw new Error('Token sin sujeto');
    }

    return {
      id: payload.sub,
      username: String(payload.username ?? ''),
      email: String(payload.email ?? '')
    };
  } catch {
    throw new AppError(401, 'Token invalido o expirado', 'INVALID_TOKEN');
  }
}
