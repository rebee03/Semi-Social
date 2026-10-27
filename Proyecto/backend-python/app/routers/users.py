import hashlib
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.auth import current_user
from app.config import get_settings
from app.database import connection
from app.errors import AppError
from app.presenters import full_user, public_user
from app.schemas import ProfileUpdateInput, UserContext

router = APIRouter(prefix="/users", tags=["users"])
AuthenticatedUser = Annotated[UserContext, Depends(current_user)]


@router.get("/me")
async def get_profile(user: AuthenticatedUser) -> dict:
    async with connection() as database:
        cursor = await database.execute(
            """SELECT id, username, email, full_name, dpi, profile_image_key,
                      profile_image_url
               FROM users WHERE id = %s""",
            (user.id,),
        )
        row = await cursor.fetchone()
    if row is None:
        raise AppError(404, "Usuario no encontrado", "USER_NOT_FOUND")
    return full_user(row)


@router.put("/me")
async def update_profile(input: ProfileUpdateInput, user: AuthenticatedUser) -> dict:
    settings = get_settings()
    if settings.identity_profile_provider != "local-rds":
        raise AppError(
            501,
            "La sincronizacion de perfil con Cognito aun no esta configurada",
            "COGNITO_PROFILE_NOT_CONFIGURED",
        )
    password_hash = hashlib.md5(input.currentPassword.encode(), usedforsecurity=False).hexdigest()
    async with connection() as database:
        verified = await database.execute(
            "SELECT 1 FROM users WHERE id = %s AND password_md5 = %s",
            (user.id, password_hash),
        )
        if await verified.fetchone() is None:
            raise AppError(403, "La contraseña actual es incorrecta", "INVALID_PASSWORD")
        cursor = await database.execute(
            """UPDATE users
               SET full_name = %s, dpi = %s,
                   profile_image_key = COALESCE(%s, profile_image_key),
                   profile_image_url = COALESCE(%s, profile_image_url), updated_at = NOW()
               WHERE id = %s
               RETURNING id, username, email, full_name, dpi, profile_image_url""",
            (
                input.fullName.strip(),
                input.dpi.strip(),
                input.profilePhotoKey,
                str(input.profilePhotoUrl) if input.profilePhotoUrl else None,
                user.id,
            ),
        )
        row = await cursor.fetchone()
    return full_user(row)


@router.get("")
async def list_non_friends(user: AuthenticatedUser, scope: str = Query(...)) -> list[dict]:
    if scope != "non-friends":
        raise AppError(400, "El scope solicitado no es valido", "INVALID_SCOPE")
    async with connection() as database:
        cursor = await database.execute(
            """SELECT u.id, u.username, u.full_name, u.profile_image_url,
                      CASE WHEN sent.id IS NOT NULL THEN 'sent'
                           WHEN received.id IS NOT NULL THEN 'received'
                           ELSE 'none' END AS request_status
               FROM users u
               LEFT JOIN friend_requests sent
                 ON sent.requester_id = %s AND sent.addressee_id = u.id
                AND sent.status = 'pending'
               LEFT JOIN friend_requests received
                 ON received.requester_id = u.id AND received.addressee_id = %s
                AND received.status = 'pending'
               WHERE u.id <> %s AND u.email_verified = TRUE
                 AND NOT EXISTS (
                   SELECT 1 FROM friendships f
                   WHERE f.user_a_id = LEAST(%s::uuid, u.id)
                     AND f.user_b_id = GREATEST(%s::uuid, u.id))
               ORDER BY u.full_name ASC""",
            (user.id, user.id, user.id, user.id, user.id),
        )
        rows = await cursor.fetchall()
    return [{**public_user(row), "requestStatus": row["request_status"]} for row in rows]
