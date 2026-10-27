from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache

from dotenv import load_dotenv

load_dotenv()


def _boolean(name: str, default: bool) -> bool:
    value = os.getenv(name)
    return default if value is None else value.lower() == "true"


def _required(name: str) -> str:
    value = os.getenv(name)
    if value is None or not value.strip():
        raise RuntimeError(f"Falta la variable obligatoria {name}")
    return value


@dataclass(frozen=True, slots=True)
class Settings:
    environment: str
    host: str
    port: int
    cors_origins: tuple[str, ...]
    enable_local_auth: bool
    auth_token_provider: str
    identity_profile_provider: str
    jwt_secret: str
    jwt_expires_minutes: int
    db_host: str
    db_port: int
    db_user: str
    db_password: str
    db_name: str
    db_schema: str
    db_ssl: bool
    db_ssl_reject_unauthorized: bool
    db_pool_min: int
    db_pool_max: int


@lru_cache
def get_settings() -> Settings:
    environment = os.getenv("ENVIRONMENT", "development")
    settings = Settings(
        environment=environment,
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "3001")),
        cors_origins=tuple(
            origin.strip()
            for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
            if origin.strip()
        ),
        enable_local_auth=_boolean("ENABLE_LOCAL_AUTH", True),
        auth_token_provider=os.getenv("AUTH_TOKEN_PROVIDER", "local-jwt"),
        identity_profile_provider=os.getenv("IDENTITY_PROFILE_PROVIDER", "local-rds"),
        jwt_secret=_required("JWT_SECRET"),
        jwt_expires_minutes=int(os.getenv("JWT_EXPIRES_MINUTES", "120")),
        db_host=_required("DB_HOST"),
        db_port=int(os.getenv("DB_PORT", "5432")),
        db_user=_required("DB_USER"),
        db_password=os.getenv("DB_PASSWORD", ""),
        db_name=_required("DB_NAME"),
        db_schema=os.getenv("DB_SCHEMA", "semi_social_i2"),
        db_ssl=_boolean("DB_SSL", True),
        db_ssl_reject_unauthorized=_boolean("DB_SSL_REJECT_UNAUTHORIZED", False),
        db_pool_min=int(os.getenv("DB_POOL_MIN", "1")),
        db_pool_max=int(os.getenv("DB_POOL_MAX", "5")),
    )
    if not settings.db_schema.replace("_", "a").isalnum():
        raise RuntimeError("DB_SCHEMA contiene caracteres invalidos")
    if len(settings.jwt_secret) < 32:
        raise RuntimeError("JWT_SECRET debe tener al menos 32 caracteres")
    if settings.auth_token_provider not in {"local-jwt", "cognito"}:
        raise RuntimeError("AUTH_TOKEN_PROVIDER no es valido")
    if settings.identity_profile_provider not in {"local-rds", "cognito"}:
        raise RuntimeError("IDENTITY_PROFILE_PROVIDER no es valido")
    if environment == "production" and settings.auth_token_provider == "local-jwt":
        raise RuntimeError("AUTH_TOKEN_PROVIDER=local-jwt no esta permitido en produccion")
    if environment == "production" and settings.identity_profile_provider == "local-rds":
        raise RuntimeError("IDENTITY_PROFILE_PROVIDER=local-rds no esta permitido en produccion")
    return settings
