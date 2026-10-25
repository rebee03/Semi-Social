import json
import logging
from typing import Any
from uuid import UUID, uuid4

from app.database import connection, transaction
from app.errors import AppError

CHAT_NOTIFICATION_CHANNEL = "semi_social_chat"
logger = logging.getLogger(__name__)


def ordered_users(first: UUID, second: UUID) -> tuple[UUID, UUID]:
    return tuple(sorted((first, second), key=str))


async def assert_friends(user_id: UUID, other_id: UUID) -> None:
    user_a, user_b = ordered_users(user_id, other_id)
    async with connection() as database:
        cursor = await database.execute(
            "SELECT 1 FROM friendships WHERE user_a_id = %s AND user_b_id = %s",
            (user_a, user_b),
        )
        if await cursor.fetchone() is None:
            raise AppError(403, "Solo puedes chatear con tus amigos", "NOT_FRIENDS")


async def send_direct_message(sender_id: UUID, recipient_id: UUID, content: str) -> dict[str, Any]:
    user_a, user_b = ordered_users(sender_id, recipient_id)
    async with transaction() as database:
        friendship = await database.execute(
            "SELECT 1 FROM friendships WHERE user_a_id = %s AND user_b_id = %s",
            (user_a, user_b),
        )
        if await friendship.fetchone() is None:
            raise AppError(403, "Solo puedes chatear con tus amigos", "NOT_FRIENDS")
        await database.execute(
            """INSERT INTO conversations (id, user_a_id, user_b_id)
               VALUES (%s, %s, %s) ON CONFLICT (user_a_id, user_b_id) DO NOTHING""",
            (uuid4(), user_a, user_b),
        )
        conversation_cursor = await database.execute(
            "SELECT id FROM conversations WHERE user_a_id = %s AND user_b_id = %s",
            (user_a, user_b),
        )
        conversation = await conversation_cursor.fetchone()
        inserted_cursor = await database.execute(
            """INSERT INTO messages (id, conversation_id, sender_id, body)
               VALUES (%s, %s, %s, %s) RETURNING id, body, created_at""",
            (uuid4(), conversation["id"], sender_id, content.strip()),
        )
        inserted = await inserted_cursor.fetchone()
        message = {
            "id": inserted["id"],
            "from": sender_id,
            "to": recipient_id,
            "content": inserted["body"],
            "createdAt": inserted["created_at"],
        }
    payload = json.dumps(message, default=str, ensure_ascii=False, separators=(",", ":"))
    try:
        async with connection() as database:
            await database.execute("SELECT pg_notify(%s, %s)", (CHAT_NOTIFICATION_CHANNEL, payload))
    except Exception:
        # El mensaje ya fue confirmado; el respaldo HTTP evita perderlo si NOTIFY falla.
        logger.exception("No se pudo publicar la notificacion del mensaje %s", message["id"])
    return message


async def list_direct_messages(user_id: UUID, friend_id: UUID) -> list[dict[str, Any]]:
    await assert_friends(user_id, friend_id)
    user_a, user_b = ordered_users(user_id, friend_id)
    async with connection() as database:
        cursor = await database.execute(
            """SELECT m.id, m.sender_id, m.body, m.created_at
               FROM conversations c INNER JOIN messages m ON m.conversation_id = c.id
               WHERE c.user_a_id = %s AND c.user_b_id = %s ORDER BY m.created_at ASC""",
            (user_a, user_b),
        )
        rows = await cursor.fetchall()
    return [
        {
            "id": row["id"],
            "from": row["sender_id"],
            "to": friend_id if row["sender_id"] == user_id else user_id,
            "content": row["body"],
            "createdAt": row["created_at"],
        }
        for row in rows
    ]
