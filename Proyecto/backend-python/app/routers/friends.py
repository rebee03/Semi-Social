from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends
from psycopg.errors import UniqueViolation

from app.auth import current_user
from app.database import connection, transaction
from app.errors import AppError
from app.presenters import public_user
from app.schemas import FriendRequestInput, FriendResponseInput, UserContext

router = APIRouter(prefix="/friends", tags=["friends"])
AuthenticatedUser = Annotated[UserContext, Depends(current_user)]


def ordered_users(first: UUID, second: UUID) -> tuple[UUID, UUID]:
    return tuple(sorted((first, second), key=str))


@router.get("")
async def list_friends(user: AuthenticatedUser) -> list[dict]:
    async with connection() as database:
        cursor = await database.execute(
            """SELECT u.id, u.username, u.full_name, u.profile_image_url
               FROM users u
               INNER JOIN friendships f
                 ON (f.user_a_id = %s AND f.user_b_id = u.id)
                 OR (f.user_b_id = %s AND f.user_a_id = u.id)
               WHERE u.id <> %s ORDER BY u.full_name ASC""",
            (user.id, user.id, user.id),
        )
        rows = await cursor.fetchall()
    return [public_user(row) for row in rows]


@router.get("/requests")
async def list_requests(user: AuthenticatedUser) -> list[dict]:
    async with connection() as database:
        cursor = await database.execute(
            """SELECT fr.id AS request_id, fr.created_at,
                      u.id, u.username, u.full_name, u.profile_image_url
               FROM friend_requests fr INNER JOIN users u ON u.id = fr.requester_id
               WHERE fr.addressee_id = %s AND fr.status = 'pending'
               ORDER BY fr.created_at DESC""",
            (user.id,),
        )
        rows = await cursor.fetchall()
    return [
        {"id": row["request_id"], "from": public_user(row), "createdAt": row["created_at"]}
        for row in rows
    ]


@router.post("/requests", status_code=201)
async def send_request(input: FriendRequestInput, user: AuthenticatedUser) -> dict:
    if input.toUserId == user.id:
        raise AppError(400, "No puedes enviarte una solicitud", "SELF_FRIEND_REQUEST")
    user_a, user_b = ordered_users(user.id, input.toUserId)
    try:
        async with transaction() as database:
            target = await database.execute(
                "SELECT 1 FROM users WHERE id = %s AND email_verified = TRUE",
                (input.toUserId,),
            )
            if await target.fetchone() is None:
                raise AppError(404, "Usuario no encontrado", "USER_NOT_FOUND")
            friendship = await database.execute(
                "SELECT 1 FROM friendships WHERE user_a_id = %s AND user_b_id = %s",
                (user_a, user_b),
            )
            if await friendship.fetchone() is not None:
                raise AppError(400, "Ya son amigos", "ALREADY_FRIENDS")
            pending = await database.execute(
                """SELECT 1 FROM friend_requests WHERE status = 'pending'
                   AND ((requester_id = %s AND addressee_id = %s)
                     OR (requester_id = %s AND addressee_id = %s))""",
                (user.id, input.toUserId, input.toUserId, user.id),
            )
            if await pending.fetchone() is not None:
                raise AppError(400, "Ya existe una solicitud pendiente", "FRIEND_REQUEST_EXISTS")
            request_id = uuid4()
            cursor = await database.execute(
                """INSERT INTO friend_requests (id, requester_id, addressee_id)
                   VALUES (%s, %s, %s) RETURNING id, status""",
                (request_id, user.id, input.toUserId),
            )
            return await cursor.fetchone()
    except UniqueViolation as error:
        raise AppError(400, "Ya existe una solicitud pendiente", "FRIEND_REQUEST_EXISTS") from error


@router.put("/requests/{request_id}")
async def respond_request(
    request_id: UUID, input: FriendResponseInput, user: AuthenticatedUser
) -> dict:
    status = "accepted" if input.action == "accept" else "rejected"
    async with transaction() as database:
        cursor = await database.execute(
            """SELECT requester_id, addressee_id FROM friend_requests
               WHERE id = %s AND addressee_id = %s AND status = 'pending' FOR UPDATE""",
            (request_id, user.id),
        )
        pending = await cursor.fetchone()
        if pending is None:
            raise AppError(404, "Solicitud pendiente no encontrada", "FRIEND_REQUEST_NOT_FOUND")
        if input.action == "accept":
            user_a, user_b = ordered_users(pending["requester_id"], pending["addressee_id"])
            await database.execute(
                """INSERT INTO friendships (id, user_a_id, user_b_id)
                   VALUES (%s, %s, %s) ON CONFLICT (user_a_id, user_b_id) DO NOTHING""",
                (uuid4(), user_a, user_b),
            )
        await database.execute(
            "UPDATE friend_requests SET status = %s, updated_at = NOW() WHERE id = %s",
            (status, request_id),
        )
    return {"id": request_id, "status": status}
