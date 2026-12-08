from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

PostType = Literal["discussion", "question", "help"]


class PostCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    group_id: str | None = None
    title: str = Field(..., min_length=2, max_length=200)
    content: str = Field(..., min_length=1, max_length=5000)
    image_url: str | None = Field(default=None, max_length=500)
    post_type: PostType = "discussion"


class PostUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=2, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=5000)
    image_url: str | None = Field(default=None, max_length=500)
    post_type: PostType | None = None


class PostResponse(BaseModel):
    id: str
    user_id: str
    group_id: str | None = None
    title: str
    content: str
    image_url: str | None = None
    post_type: PostType
    like_count: int = 0
    comment_count: int = 0
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PaginatedPostsResponse(BaseModel):
    items: list[PostResponse]
    total: int
    limit: int
    offset: int


class CommentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content: str = Field(..., min_length=1, max_length=2000)


class CommentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    content: str = Field(..., min_length=1, max_length=2000)


class CommentResponse(BaseModel):
    id: str
    post_id: str
    user_id: str
    content: str
    created_at: datetime | None = None
    updated_at: datetime | None = None


class LikeResponse(BaseModel):
    id: str
    post_id: str
    user_id: str
    created_at: datetime | None = None


class LikesSummaryResponse(BaseModel):
    post_id: str
    count: int
    liked_by_me: bool

