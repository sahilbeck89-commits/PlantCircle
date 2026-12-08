from fastapi import APIRouter, Depends, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.community import CommentCreate, CommentResponse, CommentUpdate
from app.services import post_service

router = APIRouter(tags=["Community Comments"])


@router.post(
    "/posts/{post_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_comment(
    post_id: str,
    payload: CommentCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> CommentResponse:
    return post_service.create_comment(current_user, post_id, payload, client)


@router.get("/posts/{post_id}/comments", response_model=list[CommentResponse])
def list_comments(
    post_id: str,
    _current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[CommentResponse]:
    return post_service.list_comments(post_id, client)


@router.patch("/comments/{comment_id}", response_model=CommentResponse)
def update_comment(
    comment_id: str,
    payload: CommentUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> CommentResponse:
    return post_service.update_comment(current_user, comment_id, payload, client)


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_comment(
    comment_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    post_service.delete_comment(current_user, comment_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

