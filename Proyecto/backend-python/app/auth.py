from __future__ import annotations

from typing import Protocol

import jwt
from fastapi import Header

from app.config import get_settings
from app.database import connection
from app.errors import AppError
from app.schemas import UserContext


class TokenVerifier(Protocol):
    async def verify(self, token: str) -> UserContext: ...


class LocalJwtTokenVerifier:
    async def verify(self, token: str) -> UserContext:
        settings = get_settings()
        try:
            claims = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
            return UserContext(id=claims["sub"], username=claims["username"], email=claims["email"])
        except (jwt.PyJWTError, KeyError, ValueError) as error:
            raise AppError(401, "Token invalido o vencido", "INVALID_TOKEN") from error


class PendingCognitoTokenVerifier:
    async def verify(self, _token: str) -> UserContext:
        raise AppError(
            401,
            "La validacion de tokens de Cognito aun no esta configurada",
            "COGNITO_VERIFIER_NOT_CONFIGURED",
        )


def get_token_verifier() -> TokenVerifier:
    if get_settings().auth_token_provider == "local-jwt":
        return LocalJwtTokenVerifier()
    return PendingCognitoTokenVerifier()


def bearer_token(header: str | None) -> str:
    if not header or not header.startswith("Bearer "):
        raise AppError(401, "Se requiere un token Bearer", "AUTH_REQUIRED")
    return header.removeprefix("Bearer ")


async def current_user(authorization: str | None = Header(default=None)) -> UserContext:
    user = await get_token_verifier().verify(bearer_token(authorization))
    async with connection() as database:
        cursor = await database.execute(
            "SELECT id, username, email FROM users WHERE id = %s", (user.id,)
        )
        row = await cursor.fetchone()
    if row is None:
        raise AppError(401, "El usuario del token no existe", "TOKEN_USER_NOT_FOUND")
    return UserContext(**row)
