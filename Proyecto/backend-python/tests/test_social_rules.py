from contextlib import asynccontextmanager
from uuid import UUID

import pytest

from app import chat
from app.errors import AppError
from app.routers import friends
from app.schemas import FriendRequestInput, UserContext

USER = UserContext(
    id=UUID("00000000-0000-0000-0000-000000000001"),
    username="ana",
    email="ana@example.com",
)
OTHER = UUID("00000000-0000-0000-0000-000000000002")


class EmptyCursor:
    async def fetchone(self):
        return None


class EmptyDatabase:
    async def execute(self, _query, _parameters=()):
        return EmptyCursor()


@asynccontextmanager
async def empty_connection():
    yield EmptyDatabase()


async def test_cannot_send_friend_request_to_self() -> None:
    with pytest.raises(AppError, match="No puedes enviarte") as error:
        await friends.send_request(FriendRequestInput(toUserId=USER.id), USER)
    assert error.value.status_code == 400


async def test_chat_requires_friendship(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(chat, "connection", empty_connection)
    with pytest.raises(AppError, match="Solo puedes chatear con tus amigos") as error:
        await chat.assert_friends(USER.id, OTHER)
    assert error.value.status_code == 403


async def test_only_recipient_can_answer_request(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(friends, "transaction", empty_connection)
    with pytest.raises(AppError, match="Solicitud pendiente no encontrada") as error:
        await friends.respond_request(
            UUID("00000000-0000-0000-0000-000000000003"),
            friends.FriendResponseInput(action="accept"),
            USER,
        )
    assert error.value.status_code == 404
