from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl, field_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class UserContext(StrictModel):
    id: UUID
    username: str
    email: str


class PublicUser(StrictModel):
    id: UUID
    fullName: str
    username: str
    photoUrl: str | None


class FullUser(PublicUser):
    email: EmailStr
    dpi: str


class RegisterInput(StrictModel):
    fullName: str = Field(min_length=2, max_length=150)
    username: str = Field(pattern=r"^[A-Za-z0-9_.-]{3,50}$")
    email: EmailStr
    dpi: str = Field(min_length=4, max_length=30)
    password: str = Field(min_length=8, max_length=128)
    profilePhotoKey: str = Field(min_length=1, max_length=500)
    profilePhotoUrl: HttpUrl = Field(max_length=1_000)

    @field_validator("fullName", "username", "email", "dpi", "profilePhotoKey", mode="before")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class ConfirmInput(StrictModel):
    username: str = Field(min_length=1)
    code: str = Field(pattern=r"^\d{6}$")

    @field_validator("username", "code", mode="before")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class UsernameInput(StrictModel):
    username: str = Field(min_length=1)

    @field_validator("username", mode="before")
    @classmethod
    def strip_username(cls, value: str) -> str:
        return value.strip()


class LoginInput(UsernameInput):
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateInput(StrictModel):
    fullName: str = Field(min_length=2, max_length=150)
    dpi: str = Field(min_length=4, max_length=30)
    currentPassword: str = Field(min_length=1, max_length=128)
    profilePhotoKey: str | None = Field(default=None, max_length=500)
    profilePhotoUrl: HttpUrl | None = Field(default=None, max_length=1_000)

    @field_validator("fullName", "dpi", "profilePhotoKey", mode="before")
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return value.strip() if isinstance(value, str) else value


class FriendRequestInput(StrictModel):
    toUserId: UUID


class FriendResponseInput(StrictModel):
    action: Literal["accept", "reject"]


class PostInput(StrictModel):
    imageKey: str = Field(min_length=1, max_length=500)
    imageUrl: HttpUrl = Field(max_length=1_000)
    description: str = Field(default="", max_length=10_000)

    @field_validator("imageKey", "description", mode="before")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class CommentInput(StrictModel):
    content: str = Field(min_length=1, max_length=2_000)

    @field_validator("content", mode="before")
    @classmethod
    def strip_content(cls, value: str) -> str:
        return value.strip()


class ChatInput(StrictModel):
    content: str = Field(min_length=1, max_length=2_000)

    @field_validator("content", mode="before")
    @classmethod
    def strip_content(cls, value: str) -> str:
        return value.strip()


class WebSocketMessageInput(StrictModel):
    type: Literal["message"]
    to: UUID
    content: str = Field(min_length=1, max_length=2_000)

    @field_validator("content", mode="before")
    @classmethod
    def strip_content(cls, value: str) -> str:
        return value.strip()


class ChatMessage(StrictModel):
    id: UUID
    from_: UUID = Field(alias="from", serialization_alias="from")
    to: UUID
    content: str
    createdAt: datetime
