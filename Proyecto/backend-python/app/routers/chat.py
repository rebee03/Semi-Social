from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.auth import current_user
from app.chat import list_direct_messages, send_direct_message
from app.schemas import ChatInput, UserContext

router = APIRouter(prefix="/chat", tags=["chat"])
AuthenticatedUser = Annotated[UserContext, Depends(current_user)]


@router.get("/{friend_id}/messages")
async def list_messages(friend_id: UUID, user: AuthenticatedUser) -> list[dict]:
    return await list_direct_messages(user.id, friend_id)


@router.post("/{friend_id}/messages", status_code=201)
async def send_message(friend_id: UUID, input: ChatInput, user: AuthenticatedUser) -> dict:
    return await send_direct_message(user.id, friend_id, input.content)
