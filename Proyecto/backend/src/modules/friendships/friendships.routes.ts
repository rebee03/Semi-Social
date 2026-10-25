import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler, requireParam } from '../../utils/http';

const router = Router();
const sendRequestSchema = z.object({ toUserId: z.string().uuid() });
const respondRequestSchema = z.object({ action: z.enum(['accept', 'reject']) });

function orderedUsers(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

interface PublicUserRow {
  id: string;
  username: string;
  full_name: string;
  profile_image_url: string | null;
}

function publicUser(user: PublicUserRow) {
  return {
    id: user.id,
    fullName: user.full_name,
    username: user.username,
    photoUrl: user.profile_image_url
  };
}

router.get('/', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<PublicUserRow>(
    `SELECT u.id, u.username, u.full_name, u.profile_image_url
     FROM users u
     INNER JOIN friendships f
       ON (f.user_a_id = $1 AND f.user_b_id = u.id)
       OR (f.user_b_id = $1 AND f.user_a_id = u.id)
     WHERE u.id <> $1
     ORDER BY u.full_name ASC`,
    [request.authUser?.id]
  );

  response.json(result.rows.map(publicUser));
}));

router.get('/requests', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<PublicUserRow & { request_id: string; created_at: Date }>(
    `SELECT fr.id AS request_id, fr.created_at,
            u.id, u.username, u.full_name, u.profile_image_url
     FROM friend_requests fr
     INNER JOIN users u ON u.id = fr.requester_id
     WHERE fr.addressee_id = $1 AND fr.status = 'pending'
     ORDER BY fr.created_at DESC`,
    [request.authUser?.id]
  );

  response.json(result.rows.map((row) => ({
    id: row.request_id,
    from: publicUser(row),
    createdAt: row.created_at
  })));
}));

router.post('/requests', requireAuth, asyncHandler(async (request, response) => {
  const { toUserId } = sendRequestSchema.parse(request.body);
  const currentId = request.authUser?.id as string;

  if (toUserId === currentId) {
    throw new AppError(400, 'No puedes enviarte una solicitud', 'SELF_FRIEND_REQUEST');
  }

  const target = await query(
    'SELECT 1 FROM users WHERE id = $1 AND email_verified = TRUE',
    [toUserId]
  );
  if (target.rowCount === 0) {
    throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  }

  const [userA, userB] = orderedUsers(currentId, toUserId);
  const existingFriendship = await query(
    'SELECT 1 FROM friendships WHERE user_a_id = $1 AND user_b_id = $2',
    [userA, userB]
  );
  if ((existingFriendship.rowCount ?? 0) > 0) {
    throw new AppError(400, 'Ya son amigos', 'ALREADY_FRIENDS');
  }

  const pending = await query(
    `SELECT 1 FROM friend_requests
     WHERE status = 'pending'
       AND ((requester_id = $1 AND addressee_id = $2)
         OR (requester_id = $2 AND addressee_id = $1))`,
    [currentId, toUserId]
  );
  if ((pending.rowCount ?? 0) > 0) {
    throw new AppError(400, 'Ya existe una solicitud pendiente', 'FRIEND_REQUEST_EXISTS');
  }

  const result = await query<{ id: string; status: 'pending' }>(
    `INSERT INTO friend_requests (id, requester_id, addressee_id)
     VALUES ($1, $2, $3)
     RETURNING id, status`,
    [randomUUID(), currentId, toUserId]
  );

  response.status(201).json(result.rows[0]);
}));

router.put('/requests/:requestId', requireAuth, asyncHandler(async (request, response) => {
  const requestId = requireParam(request.params.requestId, 'requestId');
  const { action } = respondRequestSchema.parse(request.body);
  const currentId = request.authUser?.id as string;
  const status = action === 'accept' ? 'accepted' : 'rejected';

  const result = await withTransaction(async (client) => {
    const pending = await client.query<{ requester_id: string; addressee_id: string }>(
      `SELECT requester_id, addressee_id
       FROM friend_requests
       WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
       FOR UPDATE`,
      [requestId, currentId]
    );

    if (pending.rowCount === 0) {
      throw new AppError(404, 'Solicitud pendiente no encontrada', 'FRIEND_REQUEST_NOT_FOUND');
    }

    if (action === 'accept') {
      const [userA, userB] = orderedUsers(
        pending.rows[0].requester_id,
        pending.rows[0].addressee_id
      );
      await client.query(
        `INSERT INTO friendships (id, user_a_id, user_b_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_a_id, user_b_id) DO NOTHING`,
        [randomUUID(), userA, userB]
      );
    }

    await client.query(
      `UPDATE friend_requests SET status = $1, updated_at = NOW() WHERE id = $2`,
      [status, requestId]
    );
    return { id: requestId, status };
  });

  response.json(result);
}));

export { router as friendshipsRouter };
