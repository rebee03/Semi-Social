import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler } from '../../utils/http';
import { hashPassword, verifyPassword } from '../../utils/password';

const router = Router();

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  dpi: z.string().trim().min(4).max(30),
  profileImageKey: z.string().trim().max(500).nullable().optional(),
  currentPassword: z.string().min(1).max(128)
});

const publicUserFields = `
  u.id,
  u.username,
  u.email,
  u.full_name,
  u.dpi,
  u.profile_image_key,
  u.email_verified,
  u.created_at
`;

function mapUser(user: {
  id: string;
  username: string;
  email: string;
  full_name: string;
  dpi: string;
  profile_image_key: string | null;
  email_verified: boolean;
  created_at: Date;
}) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    fullName: user.full_name,
    dpi: user.dpi,
    profileImageKey: user.profile_image_key,
    emailVerified: user.email_verified,
    createdAt: user.created_at
  };
}

router.get('/me', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<Parameters<typeof mapUser>[0]>(
    `SELECT ${publicUserFields} FROM users u WHERE u.id = $1`,
    [request.authUser?.id]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  }

  response.json({ user: mapUser(result.rows[0]) });
}));

router.patch('/me', requireAuth, asyncHandler(async (request, response) => {
  const input = updateProfileSchema.parse(request.body);
  const current = await query<{ password_md5: string }>(
    'SELECT password_md5 FROM users WHERE id = $1',
    [request.authUser?.id]
  );

  if (current.rowCount === 0 || !verifyPassword(input.currentPassword, current.rows[0].password_md5)) {
    throw new AppError(403, 'La contrasena actual es incorrecta', 'INVALID_CURRENT_PASSWORD');
  }

  const result = await query<Parameters<typeof mapUser>[0]>(
    `UPDATE users
     SET full_name = $1,
         dpi = $2,
         profile_image_key = $3,
         updated_at = NOW()
     WHERE id = $4
     RETURNING ${publicUserFields.replaceAll('u.', '')}`,
    [
      input.fullName,
      input.dpi,
      input.profileImageKey ?? null,
      request.authUser?.id
    ]
  );

  response.json({ user: mapUser(result.rows[0]) });
}));

router.get('/', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<Parameters<typeof mapUser>[0]>(
    `SELECT ${publicUserFields}
     FROM users u
     WHERE u.id <> $1
       AND NOT EXISTS (
         SELECT 1 FROM friendships f
         WHERE (f.user_a_id = LEAST($1::uuid, u.id) AND f.user_b_id = GREATEST($1::uuid, u.id))
       )
     ORDER BY u.created_at DESC`,
    [request.authUser?.id]
  );

  response.json({ users: result.rows.map(mapUser) });
}));

export { router as usersRouter };
