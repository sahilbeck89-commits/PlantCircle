from fastapi import APIRouter, Depends, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.community import LikeResponse, LikesSummaryResponse
from app.services import post_service

router = APIRouter(tags=["Community Likes"])


@router.post(
    "/posts/{post_id}/like",
    response_model=LikeResponse,
    status_code=status.HTTP_201_CREATED,
)
def like_post(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> LikeResponse:
    return post_service.like_post(current_user, post_id, client)


@router.delete("/posts/{post_id}/like", status_code=status.HTTP_204_NO_CONTENT)
def unlike_post(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    post_service.unlike_post(current_user, post_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/posts/{post_id}/likes", response_model=LikesSummaryResponse)
def get_post_likes(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> LikesSummaryResponse:
    return post_service.get_post_likes(current_user, post_id, client)

