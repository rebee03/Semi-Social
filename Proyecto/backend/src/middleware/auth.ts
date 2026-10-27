import type { NextFunction, Request, Response } from 'express';
import { bearerToken, getTokenVerifier } from '../auth/token-verifier';
import { query } from '../database/pool';
import { AppError } from '../utils/http';

const tokenVerifier = getTokenVerifier();

export async function requireAuth(
  request: Request,
  _response: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tokenUser = await tokenVerifier.verify(bearerToken(request.header('authorization')));
    const result = await query<{ id: string; username: string; email: string }>(
      `SELECT id, username, email FROM users
       WHERE id::text = $1 OR cognito_sub = $1
       LIMIT 1`,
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
