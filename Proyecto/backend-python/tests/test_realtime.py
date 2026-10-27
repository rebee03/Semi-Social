from datetime import UTC, datetime
from uuid import UUID

import pytest
from pydantic import ValidationError

from app.realtime import ConnectionManager
from app.schemas import WebSocketMessageInput


class FakeSocket:
    def __init__(self) -> None:
        self.payloads: list[dict] = []

    async def send_json(self, payload: dict) -> None:
        self.payloads.append(payload)


class BrokenSocket:
    async def send_json(self, _payload: dict) -> None:
        raise OSError("conexion cerrada")


async def test_delivery_reaches_sender_and_recipient() -> None:
    manager = ConnectionManager()
    sender = FakeSocket()
    recipient = FakeSocket()
    manager.connections["u1"].add(sender)
    manager.connections["u2"].add(recipient)
    message = {
        "id": UUID("00000000-0000-0000-0000-000000000003"),
        "from": "u1",
        "to": "u2",
        "content": "Hola",
        "createdAt": datetime.now(UTC),
    }
    await manager.deliver(message)
    assert sender.payloads == recipient.payloads
    assert sender.payloads[0]["type"] == "message"
    assert sender.payloads[0]["message"] == message


async def test_broken_socket_does_not_block_other_recipient() -> None:
    manager = ConnectionManager()
    broken = BrokenSocket()
    recipient = FakeSocket()
    manager.connections["u1"].add(broken)
    manager.connections["u2"].add(recipient)
    await manager.deliver({"from": "u1", "to": "u2", "content": "Hola"})
    assert recipient.payloads[0]["message"]["content"] == "Hola"
    assert "u1" not in manager.connections


def test_websocket_input_rejects_unknown_types_and_empty_content() -> None:
    valid = WebSocketMessageInput.model_validate(
        {"type": "message", "to": "00000000-0000-0000-0000-000000000002", "content": "Hola"}
    )
    assert valid.content == "Hola"
    with pytest.raises(ValidationError):
        WebSocketMessageInput.model_validate(
            {"type": "ping", "to": "00000000-0000-0000-0000-000000000002", "content": ""}
        )


def test_websocket_content_is_trimmed_before_validation() -> None:
    with pytest.raises(ValidationError):
        WebSocketMessageInput.model_validate(
            {
                "type": "message",
                "to": "00000000-0000-0000-0000-000000000002",
                "content": "   ",
            }
        )
