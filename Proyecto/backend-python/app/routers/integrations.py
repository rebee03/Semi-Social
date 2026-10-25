from typing import Annotated

from fastapi import APIRouter, Depends

from app.auth import current_user
from app.schemas import UserContext

router = APIRouter(tags=["integrations"])
AuthenticatedUser = Annotated[UserContext, Depends(current_user)]


@router.post("/translate", status_code=501)
async def translate(_user: AuthenticatedUser) -> dict[str, str]:
    return {"message": "Amazon Translate esta pendiente del Integrante 3"}


@router.post("/bot/message", status_code=501)
async def bot_message(_user: AuthenticatedUser) -> dict[str, str]:
    return {"message": "Amazon Lex esta pendiente del Integrante 3"}
