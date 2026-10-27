import asyncio
import json
import os

import pytest
import websockets


@pytest.mark.infrastructure
async def test_message_crosses_two_instances() -> None:
    sender_url = os.getenv("WS_INSTANCE_A_URL")
    recipient_url = os.getenv("WS_INSTANCE_B_URL")
    sender_token = os.getenv("WS_SENDER_TOKEN")
    recipient_token = os.getenv("WS_RECIPIENT_TOKEN")
    recipient_id = os.getenv("WS_RECIPIENT_ID")
    if not all((sender_url, recipient_url, sender_token, recipient_token, recipient_id)):
        pytest.skip("Faltan variables para probar dos instancias")

    async with (
        websockets.connect(f"{sender_url}?token={sender_token}") as sender,
        websockets.connect(f"{recipient_url}?token={recipient_token}") as recipient,
    ):
        await sender.send(
            json.dumps({"type": "message", "to": recipient_id, "content": "prueba multiinstancia"})
        )
        sender_event, recipient_event = await asyncio.gather(
            asyncio.wait_for(sender.recv(), timeout=10),
            asyncio.wait_for(recipient.recv(), timeout=10),
        )
    assert json.loads(sender_event)["message"]["content"] == "prueba multiinstancia"
    assert json.loads(recipient_event)["message"]["content"] == "prueba multiinstancia"
