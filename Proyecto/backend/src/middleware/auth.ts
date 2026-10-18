import type { NextFunction, Request, Response } from 'express';
import { query } from '../database/pool';
import { AppError } from '../utils/http';
import { verifyAccessToken } from '../utils/jwt';

export async function requireAuth(
  request: Request,
  _response: Response,
  next: NextFunction
): Promise<void> {
  try {
    const header = request.header('authorization');

    if (!header?.startsWith('Bearer ')) {
      throw new AppError(401, 'Se requiere un token Bearer', 'AUTH_REQUIRED');
    }

    const tokenUser = verifyAccessToken(header.slice('Bearer '.length));
    const result = await query<{ id: string; username: string; email: string }>(
      'SELECT id, username, email FROM users WHERE id = $1',
      [tokenUser.id]
    );

    if (result.rowCount === 0) {
      throw new AppError(401, 'El usuario del token ya no existe', 'USER_NOT_FOUND');
    }

    request.authUser = result.rows[0];
    next();
  } catch (error) {
    next(error);
  }
}
