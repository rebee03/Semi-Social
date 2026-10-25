import { randomUUID } from 'node:crypto';
import { query, withTransaction } from '../../database/pool';
import { AppError } from '../../utils/http';

export const CHAT_NOTIFICATION_CHANNEL = 'semi_social_chat';

export interface ChatMessage {
  id: string;
  from: string;
  to: string;
  content: string;
  createdAt: Date;
}

function orderedUsers(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

export async function assertFriends(userId: string, otherUserId: string): Promise<void> {
  const [userA, userB] = orderedUsers(userId, otherUserId);
  const result = await query(
    'SELECT 1 FROM friendships WHERE user_a_id = $1 AND user_b_id = $2',
    [userA, userB]
  );

  if (result.rowCount === 0) {
    throw new AppError(403, 'Solo puedes chatear con tus amigos', 'NOT_FRIENDS');
  }
}

export async function sendDirectMessage(
  senderId: string,
  recipientId: string,
  content: string
): Promise<ChatMessage> {
  const [userA, userB] = orderedUsers(senderId, recipientId);

  return withTransaction(async (client) => {
    const friendship = await client.query(
      'SELECT 1 FROM friendships WHERE user_a_id = $1 AND user_b_id = $2',
      [userA, userB]
    );
    if (friendship.rowCount === 0) {
      throw new AppError(403, 'Solo puedes chatear con tus amigos', 'NOT_FRIENDS');
    }

    await client.query(
      `INSERT INTO conversations (id, user_a_id, user_b_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_a_id, user_b_id) DO NOTHING`,
      [randomUUID(), userA, userB]
    );
    const conversation = await client.query<{ id: string }>(
      'SELECT id FROM conversations WHERE user_a_id = $1 AND user_b_id = $2',
      [userA, userB]
    );
    const inserted = await client.query<{ id: string; body: string; created_at: Date }>(
      `INSERT INTO messages (id, conversation_id, sender_id, body)
       VALUES ($1, $2, $3, $4)
       RETURNING id, body, created_at`,
      [randomUUID(), conversation.rows[0].id, senderId, content.trim()]
    );
    const message: ChatMessage = {
      id: inserted.rows[0].id,
      from: senderId,
      to: recipientId,
      content: inserted.rows[0].body,
      createdAt: inserted.rows[0].created_at
    };

    // PostgreSQL entrega NOTIFY al confirmar la transaccion, despues de persistir.
    await client.query('SELECT pg_notify($1, $2)', [
      CHAT_NOTIFICATION_CHANNEL,
      JSON.stringify(message)
    ]);
    return message;
  });
}

export async function listDirectMessages(
  userId: string,
  friendId: string
): Promise<ChatMessage[]> {
  await assertFriends(userId, friendId);
  const [userA, userB] = orderedUsers(userId, friendId);
  const result = await query<{
    id: string;
    sender_id: string;
    body: string;
    created_at: Date;
  }>(
    `SELECT m.id, m.sender_id, m.body, m.created_at
     FROM conversations c
     INNER JOIN messages m ON m.conversation_id = c.id
     WHERE c.user_a_id = $1 AND c.user_b_id = $2
     ORDER BY m.created_at ASC`,
    [userA, userB]
  );

  return result.rows.map((message) => ({
    id: message.id,
    from: message.sender_id,
    to: message.sender_id === userId ? friendId : userId,
    content: message.body,
    createdAt: message.created_at
  }));
}
