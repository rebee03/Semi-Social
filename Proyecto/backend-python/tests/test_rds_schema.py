import os

import pytest

from app.database import connection, pool


@pytest.mark.rds
async def test_shared_rds_schema_is_ready() -> None:
    if os.getenv("RUN_RDS_TESTS") != "true":
        pytest.skip("RUN_RDS_TESTS no esta habilitado")
    await pool.open(wait=True, timeout=10)
    try:
        async with connection() as database:
            cursor = await database.execute(
                """SELECT table_name FROM information_schema.tables
                   WHERE table_schema = 'semi_social_i2'"""
            )
            tables = {row["table_name"] for row in await cursor.fetchall()}
            assert {"users", "friendships", "posts", "comments", "messages"} <= tables
            column = await database.execute(
                """SELECT 1 FROM information_schema.columns
                   WHERE table_schema = 'semi_social_i2' AND table_name = 'users'
                     AND column_name = 'profile_image_url'"""
            )
            assert await column.fetchone() is not None
    finally:
        await pool.close()
