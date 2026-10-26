from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from psycopg import AsyncConnection, conninfo
from psycopg.rows import dict_row
from psycopg_pool import AsyncConnectionPool

from app.config import get_settings

settings = get_settings()

sslmode = "disable"
if settings.db_ssl:
    sslmode = "verify-full" if settings.db_ssl_reject_unauthorized else "require"

connection_info = conninfo.make_conninfo(
    host=settings.db_host,
    port=settings.db_port,
    user=settings.db_user,
    password=settings.db_password,
    dbname=settings.db_name,
    sslmode=sslmode,
    options=f"-c search_path={settings.db_schema},public",
)

pool = AsyncConnectionPool(
    conninfo=connection_info,
    min_size=settings.db_pool_min,
    max_size=settings.db_pool_max,
    timeout=10,
    open=False,
    kwargs={"row_factory": dict_row},
)


async def open_database() -> None:
    await pool.open(wait=False)


async def close_database() -> None:
    await pool.close()


@asynccontextmanager
async def connection() -> AsyncIterator[AsyncConnection]:
    async with pool.connection() as current:
        yield current


@asynccontextmanager
async def transaction() -> AsyncIterator[AsyncConnection]:
    async with pool.connection() as current, current.transaction():
        yield current
