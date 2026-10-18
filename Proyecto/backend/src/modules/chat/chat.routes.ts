import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../database/pool';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler, requireParam } from '../../utils/http';
import {
  createMessage,
  ensureConversation,
  listMessages,
  mapMessage
} from './chat.service';

const router = Router();
const messageSchema = z.object({ body: z.string().trim().min(1).max(2_000) });

router.get('/conversations', requireAuth, asyncHandler(async (request, response) => {
  const result = await query<{
    conversation_id: string | null;
    friend_id: string;
    username: string;
    full_name: string;
    profile_image_key: string | null;
    last_message: string | null;
    last_message_at: Date | null;
  }>(
    `SELECT c.id AS conversation_id,
            u.id AS friend_id,
            u.username,
            u.full_name,
            u.profile_image_key,
            latest.body AS last_message,
            latest.created_at AS last_message_at
     FROM friendships f
     INNER JOIN users u
       ON (f.user_a_id = $1 AND f.user_b_id = u.id)
       OR (f.user_b_id = $1 AND f.user_a_id = u.id)
     LEFT JOIN conversations c
       ON (c.user_a_id = LEAST($1::uuid, u.id)
       AND c.user_b_id = GREATEST($1::uuid, u.id))
     LEFT JOIN LATERAL (
       SELECT m.body, m.created_at
       FROM messages m
       WHERE m.conversation_id = c.id
       ORDER BY m.created_at DESC
       LIMIT 1
     ) latest ON TRUE
     ORDER BY latest.created_at DESC NULLS LAST, u.full_name ASC`,
    [request.authUser?.id]
  );

  response.json({
    conversations: result.rows.map((row) => ({
      id: row.conversation_id,
      friend: {
        id: row.friend_id,
        username: row.username,
        fullName: row.full_name,
        profileImageKey: row.profile_image_key
      },
      lastMessage: row.last_message
        ? { body: row.last_message, createdAt: row.last_message_at }
        : null
    }))
  });
}));

router.post('/conversations/:friendId', requireAuth, asyncHandler(async (request, response) => {
  const friendId = requireParam(request.params.friendId, 'friendId');
  const conversationId = await ensureConversation(request.authUser?.id as string, friendId);
  response.status(201).json({ conversation: { id: conversationId, friendId } });
}));

router.get('/conversations/:conversationId/messages', requireAuth, asyncHandler(async (request, response) => {
  const conversationId = requireParam(request.params.conversationId, 'conversationId');
  const limit = Number(request.query.limit ?? 50);
  const before = typeof request.query.before === 'string' ? request.query.before : undefined;
  const messages = await listMessages(
    conversationId,
    request.authUser?.id as string,
    Number.isFinite(limit) ? limit : 50,
    before
  );
  response.json({ messages: messages.map(mapMessage) });
}));

router.post('/conversations/:conversationId/messages', requireAuth, asyncHandler(async (request, response) => {
  const conversationId = requireParam(request.params.conversationId, 'conversationId');
  const input = messageSchema.parse(request.body);
  const message = await createMessage(conversationId, request.authUser?.id as string, input.body);
  response.status(201).json({ message: mapMessage(message) });
}));

router.patch('/conversations/:conversationId/read', requireAuth, asyncHandler(async (request, response) => {
  const conversationId = requireParam(request.params.conversationId, 'conversationId');
  const userId = request.authUser?.id as string;
  const participant = await query(
    `SELECT 1 FROM conversations
     WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)`,
    [conversationId, userId]
  );

  if (participant.rowCount === 0) {
    throw new AppError(403, 'No tienes acceso a esta conversacion', 'CONVERSATION_FORBIDDEN');
  }

  const updated = await query(
    `UPDATE messages SET read_at = NOW()
     WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
    [conversationId, userId]
  );
  response.json({ markedAsRead: updated.rowCount });
}));

export { router as chatRouter };
