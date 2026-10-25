import { randomInt, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler } from '../../utils/http';
import { createAccessToken } from '../../utils/jwt';
import { hashPassword, verifyPassword } from '../../utils/password';

const router = Router();

const registerSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9_.-]+$/).optional(),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(320),
  dpi: z.string().trim().min(4).max(30),
  password: z.string().min(8).max(128),
  profilePhotoKey: z.string().trim().max(500),
  profilePhotoUrl: z.string().trim().url().max(1_000)
});

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1).max(128)
});

const verifySchema = z.object({
  username: z.string().trim().min(1),
  code: z.string().trim().regex(/^\d{6}$/)
});

const resendSchema = z.object({ username: z.string().trim().min(1) });

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function usernameFromEmail(email: string): string {
  const localPart = email.split('@')[0] ?? 'usuario';
  const normalized = localPart.toLowerCase().replace(/[^a-z0-9_.-]/g, '-');
  return normalized.slice(0, 50) || `usuario-${randomUUID().slice(0, 8)}`;
}

async function chooseUsername(requested: string | undefined, email: string): Promise<string> {
  const preferred = requested ?? usernameFromEmail(email);
  const existing = await query('SELECT 1 FROM users WHERE username = $1', [preferred]);

  if (existing.rowCount === 0) {
    return preferred;
  }

  if (requested) {
    throw new AppError(409, 'El nombre de usuario ya existe', 'USERNAME_EXISTS');
  }

  return `${preferred.slice(0, 40)}-${randomUUID().slice(0, 8)}`;
}

function publicUser(user: {
  id: string;
  username: string;
  email: string;
  full_name: string;
  dpi: string;
  profile_image_key: string | null;
  profile_image_url?: string | null;
  email_verified: boolean;
  created_at?: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    dpi: user.dpi,
    photoUrl: user.profile_image_url ?? null
  };
}

router.post('/register', asyncHandler(async (request, response) => {
  const input = registerSchema.parse(request.body);
  const email = normalizeEmail(input.email);
  const username = await chooseUsername(input.username, email);
  const userId = randomUUID();
  const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, '0');

  const result = await withTransaction(async (client) => {
    const inserted = await client.query<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      dpi: string;
      profile_image_key: string | null;
      email_verified: boolean;
      created_at: Date;
    }>(
      `INSERT INTO users
        (id, username, email, full_name, dpi, password_md5, profile_image_key, profile_image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, username, email, full_name, dpi, profile_image_key, profile_image_url,
                 email_verified, created_at`,
      [
        userId,
        username,
        email,
        input.fullName.trim(),
        input.dpi.trim(),
        hashPassword(input.password),
        input.profilePhotoKey,
        input.profilePhotoUrl
      ]
    );

    await client.query(
      `INSERT INTO email_verifications (id, user_id, code, expires_at)
       VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
      [randomUUID(), userId, verificationCode]
    );

    return inserted.rows[0];
  });

  response.status(201).json({
    message: process.env.NODE_ENV !== 'production'
      ? `Usuario registrado. Codigo local: ${verificationCode}`
      : 'Usuario registrado. Revisa tu correo para verificar la cuenta.'
  });
}));

router.post('/confirm', asyncHandler(async (request, response) => {
  const input = verifySchema.parse(request.body);

  const result = await withTransaction(async (client) => {
    const verification = await client.query<{ user_id: string }>(
      `SELECT ev.user_id
       FROM email_verifications ev
       INNER JOIN users u ON u.id = ev.user_id
       WHERE LOWER(u.username) = LOWER($1)
         AND ev.code = $2
         AND ev.consumed_at IS NULL
         AND ev.expires_at > NOW()
       ORDER BY ev.created_at DESC
       LIMIT 1
       FOR UPDATE OF ev`,
      [input.username, input.code]
    );

    if (verification.rowCount === 0) {
      throw new AppError(400, 'Codigo de verificacion invalido o vencido', 'INVALID_VERIFICATION_CODE');
    }

    await client.query(
      'UPDATE email_verifications SET consumed_at = NOW() WHERE user_id = $1 AND code = $2',
      [verification.rows[0].user_id, input.code]
    );
    const updated = await client.query<{
      id: string;
      username: string;
      email: string;
      full_name: string;
      dpi: string;
      profile_image_key: string | null;
      profile_image_url: string | null;
      email_verified: boolean;
    }>(
      `UPDATE users SET email_verified = TRUE, updated_at = NOW()
       WHERE id = $1
       RETURNING id, username, email, full_name, dpi, profile_image_key,
                 profile_image_url, email_verified`,
      [verification.rows[0].user_id]
    );

    return updated.rows[0];
  });

  response.json({ message: 'Correo verificado' });
}));

router.post('/resend-code', asyncHandler(async (request, response) => {
  const { username } = resendSchema.parse(request.body);
  const user = await query<{ id: string }>(
    'SELECT id FROM users WHERE LOWER(username) = LOWER($1)',
    [username]
  );
  if (user.rowCount === 0) {
    throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  }

  const verificationCode = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await query(
    `INSERT INTO email_verifications (id, user_id, code, expires_at)
     VALUES ($1, $2, $3, NOW() + INTERVAL '15 minutes')`,
    [randomUUID(), user.rows[0].id, verificationCode]
  );
  response.json({ message: `Codigo reenviado. Codigo local: ${verificationCode}` });
}));

router.post('/login', asyncHandler(async (request, response) => {
  const input = loginSchema.parse(request.body);
  const identifier = input.username.trim().toLowerCase();
  const result = await query<{
    id: string;
    username: string;
    email: string;
    full_name: string;
    dpi: string;
    profile_image_key: string | null;
    profile_image_url: string | null;
    password_md5: string;
    email_verified: boolean;
  }>(
    `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
            password_md5, email_verified
     FROM users
     WHERE LOWER(email) = $1 OR LOWER(username) = $1
     LIMIT 1`,
    [identifier]
  );

  if (result.rowCount === 0 || !verifyPassword(input.password, result.rows[0].password_md5)) {
    throw new AppError(401, 'Credenciales invalidas', 'INVALID_CREDENTIALS');
  }

  if (!result.rows[0].email_verified) {
    throw new AppError(403, 'La cuenta debe verificarse por correo', 'EMAIL_NOT_VERIFIED');
  }

  const user = result.rows[0];
  response.json({
    token: createAccessToken({ id: user.id, username: user.username, email: user.email }),
    user: publicUser(user)
  });
}));

router.post('/face-login', (_request, response) => {
  response.status(501).json({
    message: 'El login facial con Rekognition esta pendiente de los Integrantes 3 y 4'
  });
});

router.get('/me', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<{
    id: string;
    username: string;
    email: string;
    full_name: string;
    dpi: string;
    profile_image_key: string | null;
    profile_image_url: string | null;
    email_verified: boolean;
    created_at: Date;
  }>(
    `SELECT id, username, email, full_name, dpi, profile_image_key, profile_image_url,
            email_verified, created_at
     FROM users WHERE id = $1`,
    [request.authUser?.id]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  }

  response.json(publicUser(result.rows[0]));
}));

export { router as authRouter };
