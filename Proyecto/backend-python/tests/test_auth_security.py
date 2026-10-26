from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
import pytest

from app.auth import LocalJwtTokenVerifier
from app.config import get_settings
from app.errors import AppError


async def test_local_jwt_accepts_expected_identity_claims() -> None:
    settings = get_settings()
    token = jwt.encode(
        {
            "sub": "00000000-0000-0000-0000-000000000001",
            "username": "ana",
            "email": "ana@example.com",
            "exp": datetime.now(UTC) + timedelta(minutes=1),
        },
        settings.jwt_secret,
        algorithm="HS256",
    )
    user = await LocalJwtTokenVerifier().verify(token)
    assert user.id == UUID("00000000-0000-0000-0000-000000000001")
    assert user.username == "ana"


async def test_expired_token_is_rejected() -> None:
    settings = get_settings()
    token = jwt.encode(
        {
            "sub": "00000000-0000-0000-0000-000000000001",
            "username": "ana",
            "email": "ana@example.com",
            "exp": datetime.now(UTC) - timedelta(seconds=1),
        },
        settings.jwt_secret,
        algorithm="HS256",
    )
    with pytest.raises(AppError, match="Token invalido o vencido") as error:
        await LocalJwtTokenVerifier().verify(token)
    assert error.value.status_code == 401


def test_production_rejects_local_identity_providers(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("AUTH_TOKEN_PROVIDER", "local-jwt")
    monkeypatch.setenv("IDENTITY_PROFILE_PROVIDER", "local-rds")
    get_settings.cache_clear()
    with pytest.raises(RuntimeError, match="local-jwt no esta permitido"):
        get_settings()
    get_settings.cache_clear()
