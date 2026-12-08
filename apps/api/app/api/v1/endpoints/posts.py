from fastapi import APIRouter, Depends, Query, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.community import (
    PaginatedPostsResponse,
    PostCreate,
    PostResponse,
    PostType,
    PostUpdate,
)
from app.services import post_service

router = APIRouter(prefix="/posts", tags=["Community Posts"])


@router.post("", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
def create_post(
    payload: PostCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PostResponse:
    return post_service.create_post(current_user, payload, client)


@router.get("", response_model=PaginatedPostsResponse)
def list_posts(
    post_type: PostType | None = Query(default=None),
    group_id: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=120),
    sort: str = Query(default="newest", pattern="^(newest|oldest)$"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PaginatedPostsResponse:
    return post_service.list_posts(
        client,
        post_type=post_type,
        group_id=group_id,
        q=q,
        sort=sort,
        limit=limit,
        offset=offset,
    )


@router.get("/{post_id}", response_model=PostResponse)
def get_post(
    post_id: str,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PostResponse:
    return post_service.get_post(post_id, client)


@router.patch("/{post_id}", response_model=PostResponse)
def update_post(
    post_id: str,
    payload: PostUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PostResponse:
    return post_service.update_post(current_user, post_id, payload, client)


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    post_service.delete_post(current_user, post_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

