from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class AuthMeResponse(BaseModel):
    id: str
    email: str | None = None


class ProfileResponse(BaseModel):
    id: str
    username: str | None = None
    full_name: str = ""
    avatar_url: str | None = None
    bio: str | None = None
    location: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class ProfileUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: str | None = Field(default=None, min_length=3, max_length=32)
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=500)
    bio: str | None = Field(default=None, max_length=500)
    location: str | None = Field(default=None, max_length=120)
