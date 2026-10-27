from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from contextlib import suppress
from typing import Any

from fastapi import WebSocket, WebSocketDisconnect
from psycopg import AsyncConnection
from pydantic import ValidationError

from app.auth import get_token_verifier
from app.chat import CHAT_NOTIFICATION_CHANNEL, send_direct_message
from app.database import connection, connection_info
from app.errors import AppError
from app.schemas import WebSocketMessageInput


class ConnectionManager:
    def __init__(self) -> None:
        self.connections: dict[str, set[WebSocket]] = defaultdict(set)

    async def connect(self, user_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.connections[user_id].add(websocket)

    def disconnect(self, user_id: str, websocket: WebSocket) -> None:
        active = self.connections.get(user_id)
        if active is None:
            return
        active.discard(websocket)
        if not active:
            self.connections.pop(user_id, None)

    async def deliver(self, message: dict[str, Any]) -> None:
        payload = {"type": "message", "message": message}
        recipients = {str(message["from"]), str(message["to"])}
        deliveries = []
        for user_id in recipients:
            for websocket in list(self.connections.get(user_id, set())):
                deliveries.append(self._send(user_id, websocket, payload))
        await asyncio.gather(*deliveries)

    async def _send(self, user_id: str, websocket: WebSocket, payload: dict[str, Any]) -> None:
        try:
            await asyncio.wait_for(websocket.send_json(payload), timeout=2)
        except Exception:
            self.disconnect(user_id, websocket)

    async def close(self) -> None:
        for sockets in list(self.connections.values()):
            for websocket in list(sockets):
                with suppress(RuntimeError):
                    await websocket.close(code=1001, reason="Servidor cerrando")
        self.connections.clear()


class ChatNotificationSubscriber:
    def __init__(self, manager: ConnectionManager) -> None:
        self.manager = manager
        self.task: asyncio.Task | None = None

    def start(self) -> None:
        self.task = asyncio.create_task(self._listen(), name="postgres-chat-listener")

    async def _listen(self) -> None:
        while True:
            database: AsyncConnection | None = None
            try:
                database = await AsyncConnection.connect(connection_info, autocommit=True)
                await database.execute(f"LISTEN {CHAT_NOTIFICATION_CHANNEL}")
                async for notification in database.notifies():
                    if notification.channel != CHAT_NOTIFICATION_CHANNEL:
                        continue
                    try:
                        await self.manager.deliver(json.loads(notification.payload))
                    except json.JSONDecodeError, KeyError, TypeError:
                        continue
            except asyncio.CancelledError:
                raise
            except Exception:
                await asyncio.sleep(1)
            finally:
                if database is not None:
                    await database.close()

    async def stop(self) -> None:
        if self.task is None:
            return
        self.task.cancel()
        with suppress(asyncio.CancelledError):
            await self.task
        self.task = None


manager = ConnectionManager()
subscriber = ChatNotificationSubscriber(manager)


async def websocket_endpoint(websocket: WebSocket) -> None:
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=1008, reason="Se requiere un token")
        return
    try:
        user = await get_token_verifier().verify(token)
        async with connection() as database:
            cursor = await database.execute("SELECT 1 FROM users WHERE id = %s", (user.id,))
            if await cursor.fetchone() is None:
                raise AppError(401, "El usuario del token no existe")
    except Exception:
        await websocket.close(code=1008, reason="Token invalido")
        return

    user_id = str(user.id)
    await manager.connect(user_id, websocket)
    try:
        while True:
            try:
                input = WebSocketMessageInput.model_validate(await websocket.receive_json())
                await send_direct_message(user.id, input.to, input.content)
            except ValidationError, ValueError:
                await websocket.send_json({"type": "error", "message": "Mensaje no valido"})
            except AppError as error:
                await websocket.send_json({"type": "error", "message": error.message})
    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(user_id, websocket)
