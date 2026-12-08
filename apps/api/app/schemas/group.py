from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

GroupVisibility = Literal["public", "private"]
GroupRole = Literal["admin", "member"]


class GroupCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(..., min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    cover_image: str | None = Field(default=None, max_length=500)
    visibility: GroupVisibility = "public"


class GroupUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = Field(default=None, max_length=1000)
    cover_image: str | None = Field(default=None, max_length=500)
    visibility: GroupVisibility | None = None


class GroupResponse(BaseModel):
    id: str
    name: str
    description: str | None = None
    cover_image: str | None = None
    created_by: str
    visibility: GroupVisibility
    created_at: datetime | None = None
    updated_at: datetime | None = None


class GroupMemberResponse(BaseModel):
    id: str
    group_id: str
    user_id: str
    role: GroupRole
    joined_at: datetime | None = None


class GroupMemberRoleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    role: GroupRole

