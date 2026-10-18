import { randomUUID } from 'node:crypto';
import { query, withTransaction } from '../../database/pool';
import { AppError } from '../../utils/http';

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: Date;
  read_at: Date | null;
  sender_username?: string;
  sender_full_name?: string;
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
    throw new AppError(403, 'Solo puedes conversar con un amigo', 'NOT_FRIENDS');
  }
}

export async function ensureConversation(userId: string, friendId: string): Promise<string> {
  await assertFriends(userId, friendId);
  const [userA, userB] = orderedUsers(userId, friendId);

  return withTransaction(async (client) => {
    await client.query(
      `INSERT INTO conversations (id, user_a_id, user_b_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_a_id, user_b_id) DO NOTHING`,
      [randomUUID(), userA, userB]
    );
    const conversation = await client.query<{ id: string }>(
      `SELECT id FROM conversations WHERE user_a_id = $1 AND user_b_id = $2`,
      [userA, userB]
    );
    return conversation.rows[0].id;
  });
}

export async function assertConversationParticipant(
  conversationId: string,
  userId: string
): Promise<void> {
  const result = await query(
    `SELECT 1 FROM conversations
     WHERE id = $1 AND (user_a_id = $2 OR user_b_id = $2)`,
    [conversationId, userId]
  );

  if (result.rowCount === 0) {
    throw new AppError(403, 'No tienes acceso a esta conversacion', 'CONVERSATION_FORBIDDEN');
  }
}

export async function createMessage(
  conversationId: string,
  senderId: string,
  body: string
): Promise<ChatMessage> {
  await assertConversationParticipant(conversationId, senderId);
  const result = await query<ChatMessage>(
    `INSERT INTO messages (id, conversation_id, sender_id, body)
     VALUES ($1, $2, $3, $4)
     RETURNING id, conversation_id, sender_id, body, created_at, read_at`,
    [randomUUID(), conversationId, senderId, body.trim()]
  );
  return result.rows[0];
}

export async function listMessages(
  conversationId: string,
  userId: string,
  limit = 50,
  before?: string
): Promise<ChatMessage[]> {
  await assertConversationParticipant(conversationId, userId);
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const result = await query<ChatMessage>(
    `SELECT m.id, m.conversation_id, m.sender_id, m.body, m.created_at, m.read_at,
            u.username AS sender_username,
            u.full_name AS sender_full_name
     FROM messages m
     INNER JOIN users u ON u.id = m.sender_id
     WHERE m.conversation_id = $1
       AND ($2::timestamptz IS NULL OR m.created_at < $2::timestamptz)
     ORDER BY m.created_at DESC
     LIMIT $3`,
    [conversationId, before ?? null, safeLimit]
  );

  return result.rows.reverse();
}

export function mapMessage(message: ChatMessage) {
  return {
    id: message.id,
    conversationId: message.conversation_id,
    senderId: message.sender_id,
    body: message.body,
    createdAt: message.created_at,
    readAt: message.read_at,
    sender: message.sender_username
      ? { username: message.sender_username, fullName: message.sender_full_name }
      : undefined
  };
}
