from pathlib import Path

from app.chat import CHAT_NOTIFICATION_CHANNEL

PROJECT = Path(__file__).resolve().parents[2]


def test_python_and_node_share_tables_and_notification_channel() -> None:
    node_migration = (PROJECT / "backend/src/database/migrations/001_initial.sql").read_text()
    python_migration = (PROJECT / "backend-python/migrations/001_initial.sql").read_text()
    required_tables = {
        "users",
        "friend_requests",
        "friendships",
        "posts",
        "comments",
        "conversations",
        "messages",
    }
    for table in required_tables:
        assert f"semi_social_i2.{table}" in node_migration
        assert f"semi_social_i2.{table}" in python_migration

    node_chat = (PROJECT / "backend/src/modules/chat/chat.service.ts").read_text()
    assert f"'{CHAT_NOTIFICATION_CHANNEL}'" in node_chat


def test_profile_image_migration_matches_node() -> None:
    node_sql = (PROJECT / "backend/src/database/migrations/002_profile_image_url.sql").read_text()
    python_sql = (PROJECT / "backend-python/migrations/002_profile_image_url.sql").read_text()
    assert "ADD COLUMN IF NOT EXISTS profile_image_url VARCHAR(1000)" in node_sql
    assert "ADD COLUMN IF NOT EXISTS profile_image_url VARCHAR(1000)" in python_sql
