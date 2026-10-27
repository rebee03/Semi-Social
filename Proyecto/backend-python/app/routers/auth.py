import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
from fastapi import APIRouter

from app.config import get_settings
from app.database import connection, transaction
from app.errors import AppError
from app.presenters import full_user
from app.schemas import ConfirmInput, LoginInput, RegisterInput, UsernameInput

router = APIRouter(prefix="/auth", tags=["auth"])


def password_md5(password: str) -> str:
    return hashlib.md5(password.encode(), usedforsecurity=False).hexdigest()


def verification_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def access_token(user: dict) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    return jwt.encode(
        {
            "sub": str(user["id"]),
            "username": user["username"],
            "email": user["email"],
            "iat": now,
            "exp": now + timedelta(minutes=settings.jwt_expires_minutes),
        },
        settings.jwt_secret,
        algorithm="HS256",
    )


@router.post("/register", status_code=201)
async def register(input: RegisterInput) -> dict[str, str]:
    email = input.email.lower().strip()
    user_id = uuid4()
    code = verification_code()
    async with transaction() as database:
        existing = await database.execute(
            "SELECT 1 FROM users WHERE LOWER(username) = LOWER(%s)",
            (input.username.strip(),),
        )
        if await existing.fetchone() is not None:
            raise AppError(409, "El nombre de usuario ya existe", "USERNAME_EXISTS")
        await database.execute(
            """INSERT INTO users
                 (id, username, email, full_name, dpi, password_md5,
                  profile_image_key, profile_image_url)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s)""",
            (
                user_id,
                input.username.strip(),
                email,
                input.fullName.strip(),
                input.dpi.strip(),
                password_md5(input.password),
                input.profilePhotoKey.strip(),
                str(input.profilePhotoUrl),
            ),
        )
        await database.execute(
            """INSERT INTO email_verifications (id, user_id, code, expires_at)
               VALUES (%s, %s, %s, NOW() + INTERVAL '15 minutes')""",
            (uuid4(), user_id, code),
        )
    return {"message": f"Usuario registrado. Codigo local: {code}"}


@router.post("/confirm")
async def confirm(input: ConfirmInput) -> dict[str, str]:
    async with transaction() as database:
        cursor = await database.execute(
            """SELECT ev.user_id FROM email_verifications ev
               INNER JOIN users u ON u.id = ev.user_id
               WHERE LOWER(u.username) = LOWER(%s) AND ev.code = %s
                 AND ev.consumed_at IS NULL AND ev.expires_at > NOW()
               ORDER BY ev.created_at DESC LIMIT 1 FOR UPDATE OF ev""",
            (input.username.strip(), input.code),
        )
        verification = await cursor.fetchone()
        if verification is None:
            raise AppError(
                400,
                "Codigo de verificacion invalido o vencido",
                "INVALID_VERIFICATION_CODE",
            )
        await database.execute(
            "UPDATE email_verifications SET consumed_at = NOW() WHERE user_id = %s AND code = %s",
            (verification["user_id"], input.code),
        )
        await database.execute(
            "UPDATE users SET email_verified = TRUE, updated_at = NOW() WHERE id = %s",
            (verification["user_id"],),
        )
    return {"message": "Correo verificado"}


@router.post("/resend-code")
async def resend_code(input: UsernameInput) -> dict[str, str]:
    async with connection() as database:
        cursor = await database.execute(
            "SELECT id FROM users WHERE LOWER(username) = LOWER(%s)", (input.username.strip(),)
        )
        user = await cursor.fetchone()
        if user is None:
            raise AppError(404, "Usuario no encontrado", "USER_NOT_FOUND")
        code = verification_code()
        await database.execute(
            """INSERT INTO email_verifications (id, user_id, code, expires_at)
               VALUES (%s, %s, %s, NOW() + INTERVAL '15 minutes')""",
            (uuid4(), user["id"], code),
        )
    return {"message": f"Codigo reenviado. Codigo local: {code}"}


@router.post("/login")
async def login(input: LoginInput) -> dict:
    identifier = input.username.lower().strip()
    async with connection() as database:
        cursor = await database.execute(
            """SELECT id, username, email, full_name, dpi, profile_image_url,
                      password_md5, email_verified
               FROM users WHERE LOWER(email) = %s OR LOWER(username) = %s LIMIT 1""",
            (identifier, identifier),
        )
        user = await cursor.fetchone()
    if user is None or not secrets.compare_digest(
        password_md5(input.password), user["password_md5"]
    ):
        raise AppError(401, "Credenciales invalidas", "INVALID_CREDENTIALS")
    if not user["email_verified"]:
        raise AppError(403, "La cuenta debe verificarse por correo", "EMAIL_NOT_VERIFIED")
    return {"token": access_token(user), "user": full_user(user)}


@router.post("/face-login", status_code=501)
async def face_login() -> dict[str, str]:
    return {"message": "El login facial con Rekognition esta pendiente de los Integrantes 3 y 4"}
