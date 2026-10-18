import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { query, withTransaction } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler, requireParam } from '../../utils/http';

const router = Router();

function orderedUsers(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

const userProjection = `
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

router.get('/friends', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<Parameters<typeof mapUser>[0]>(
    `SELECT ${userProjection}
     FROM users u
     INNER JOIN friendships f
       ON (f.user_a_id = $1 AND f.user_b_id = u.id)
       OR (f.user_b_id = $1 AND f.user_a_id = u.id)
     WHERE u.id <> $1
     ORDER BY u.full_name ASC`,
    [request.authUser?.id]
  );

  response.json({ friends: result.rows.map(mapUser) });
}));

router.get('/requests', requireAuth, asyncHandler(async (request, response) => {
  const incoming = await query(
    `SELECT fr.id, fr.status, fr.created_at,
            json_build_object(
              'id', u.id,
              'username', u.username,
              'fullName', u.full_name,
              'email', u.email,
              'profileImageKey', u.profile_image_key
            ) AS user
     FROM friend_requests fr
     INNER JOIN users u ON u.id = fr.requester_id
     WHERE fr.addressee_id = $1 AND fr.status = 'pending'
     ORDER BY fr.created_at DESC`,
    [request.authUser?.id]
  );
  const outgoing = await query(
    `SELECT fr.id, fr.status, fr.created_at,
            json_build_object(
              'id', u.id,
              'username', u.username,
              'fullName', u.full_name,
              'email', u.email,
              'profileImageKey', u.profile_image_key
            ) AS user
     FROM friend_requests fr
     INNER JOIN users u ON u.id = fr.addressee_id
     WHERE fr.requester_id = $1 AND fr.status = 'pending'
     ORDER BY fr.created_at DESC`,
    [request.authUser?.id]
  );

  response.json({ incoming: incoming.rows, outgoing: outgoing.rows });
}));

router.post('/:userId', requireAuth, asyncHandler(async (request, response) => {
  const targetId = requireParam(request.params.userId, 'userId');
  const currentId = request.authUser?.id as string;

  if (targetId === currentId) {
    throw new AppError(400, 'No puedes enviarte una solicitud', 'SELF_FRIEND_REQUEST');
  }

  const target = await query('SELECT 1 FROM users WHERE id = $1', [targetId]);
  if (target.rowCount === 0) {
    throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  }

  const friendship = orderedUsers(currentId, targetId);
  const existingFriendship = await query(
    'SELECT 1 FROM friendships WHERE user_a_id = $1 AND user_b_id = $2',
    friendship
  );
  if ((existingFriendship.rowCount ?? 0) > 0) {
    throw new AppError(409, 'Ya son amigos', 'ALREADY_FRIENDS');
  }

  const pending = await query<{ id: string; requester_id: string; addressee_id: string }>(
    `SELECT id, requester_id, addressee_id
     FROM friend_requests
     WHERE status = 'pending'
       AND ((requester_id = $1 AND addressee_id = $2)
         OR (requester_id = $2 AND addressee_id = $1))
     LIMIT 1`,
    [currentId, targetId]
  );

  if ((pending.rowCount ?? 0) > 0) {
    throw new AppError(409, 'Ya existe una solicitud pendiente', 'FRIEND_REQUEST_EXISTS');
  }

  const result = await query<{ id: string; status: string; created_at: Date }>(
    `INSERT INTO friend_requests (id, requester_id, addressee_id)
     VALUES ($1, $2, $3)
     RETURNING id, status, created_at`,
    [randomUUID(), currentId, targetId]
  );

  response.status(201).json({ request: result.rows[0] });
}));

router.post('/requests/:requestId/accept', requireAuth, asyncHandler(async (request, response) => {
  const requestId = requireParam(request.params.requestId, 'requestId');
  const currentId = request.authUser?.id as string;

  const result = await withTransaction(async (client) => {
    const requestResult = await client.query<{ requester_id: string; addressee_id: string }>(
      `SELECT requester_id, addressee_id
       FROM friend_requests
       WHERE id = $1 AND status = 'pending' AND addressee_id = $2
       FOR UPDATE`,
      [requestId, currentId]
    );

    if (requestResult.rowCount === 0) {
      throw new AppError(404, 'Solicitud pendiente no encontrada', 'FRIEND_REQUEST_NOT_FOUND');
    }

    const requestRow = requestResult.rows[0];
    const [userA, userB] = orderedUsers(requestRow.requester_id, requestRow.addressee_id);
    await client.query(
      `INSERT INTO friendships (id, user_a_id, user_b_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_a_id, user_b_id) DO NOTHING`,
      [randomUUID(), userA, userB]
    );
    await client.query(
      `UPDATE friend_requests
       SET status = 'accepted', updated_at = NOW()
       WHERE id = $1`,
      [requestId]
    );

    return { requestId, userA, userB };
  });

  response.json({ friendship: result });
}));

router.post('/requests/:requestId/reject', requireAuth, asyncHandler(async (request, response) => {
  const requestId = requireParam(request.params.requestId, 'requestId');
  const result = await query(
    `UPDATE friend_requests
     SET status = 'rejected', updated_at = NOW()
     WHERE id = $1 AND addressee_id = $2 AND status = 'pending'
     RETURNING id, status, updated_at`,
    [requestId, request.authUser?.id]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, 'Solicitud pendiente no encontrada', 'FRIEND_REQUEST_NOT_FOUND');
  }

  response.json({ request: result.rows[0] });
}));

router.delete('/requests/:requestId', requireAuth, asyncHandler(async (request, response) => {
  const requestId = requireParam(request.params.requestId, 'requestId');
  const result = await query(
    `UPDATE friend_requests
     SET status = 'cancelled', updated_at = NOW()
     WHERE id = $1 AND requester_id = $2 AND status = 'pending'
     RETURNING id, status, updated_at`,
    [requestId, request.authUser?.id]
  );

  if (result.rowCount === 0) {
    throw new AppError(404, 'Solicitud pendiente no encontrada', 'FRIEND_REQUEST_NOT_FOUND');
  }

  response.json({ request: result.rows[0] });
}));

export { router as friendshipsRouter };
