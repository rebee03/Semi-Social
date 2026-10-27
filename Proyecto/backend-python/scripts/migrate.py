import asyncio
from pathlib import Path

from psycopg import AsyncConnection

from app.config import get_settings
from app.database import connection_info

MIGRATIONS_DIRECTORY = Path(__file__).resolve().parents[1] / "migrations"


async def migrate() -> None:
    settings = get_settings()
    async with await AsyncConnection.connect(connection_info, autocommit=True) as database:
        await database.execute(
            f"""CREATE SCHEMA IF NOT EXISTS {settings.db_schema};
                CREATE TABLE IF NOT EXISTS {settings.db_schema}.schema_migrations (
                  version VARCHAR(100) PRIMARY KEY,
                  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )"""
        )
        for path in sorted(MIGRATIONS_DIRECTORY.glob("*.sql")):
            async with database.transaction():
                await database.execute(
                    "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))",
                    ("semi-social-migrations",),
                )
                cursor = await database.execute(
                    f"SELECT 1 FROM {settings.db_schema}.schema_migrations WHERE version = %s",
                    (path.stem,),
                )
                if await cursor.fetchone() is not None:
                    continue
                sql = await asyncio.to_thread(path.read_text, encoding="utf-8")
                sql = sql.replace("semi_social_i2", settings.db_schema)
                await database.execute(sql)
                await database.execute(
                    f"INSERT INTO {settings.db_schema}.schema_migrations (version) VALUES (%s)",
                    (path.stem,),
                )
            print(f"Aplicada {path.name}")


if __name__ == "__main__":
    asyncio.run(migrate())
