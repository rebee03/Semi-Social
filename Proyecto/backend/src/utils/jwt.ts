import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from './http';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
}

const FACE_TOKEN_ISSUER = 'semi-social-backend';
const FACE_TOKEN_AUDIENCE = 'semi-social-face-auth';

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

export function createFaceAccessToken(user: AuthUser): string {
  return jwt.sign(
    { username: user.username, email: user.email, authMethod: 'face' },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: user.id,
      issuer: FACE_TOKEN_ISSUER,
      audience: FACE_TOKEN_AUDIENCE,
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

export function verifyFaceAccessToken(token: string): AuthUser {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: FACE_TOKEN_ISSUER,
      audience: FACE_TOKEN_AUDIENCE
    });

    if (typeof payload === 'string' || !payload.sub || payload.authMethod !== 'face') {
      throw new Error('Token facial invalido');
    }

    return {
      id: payload.sub,
      username: String(payload.username ?? ''),
      email: String(payload.email ?? '')
    };
  } catch {
    throw new AppError(401, 'Token facial invalido o expirado', 'INVALID_FACE_TOKEN');
  }
}
