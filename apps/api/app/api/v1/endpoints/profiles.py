from fastapi import APIRouter, Depends
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.profile import ProfileResponse, ProfileUpdate
from app.services import profile_service

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.get("/me", response_model=ProfileResponse)
def read_my_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> ProfileResponse:
    return profile_service.get_profile(current_user, client)


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> ProfileResponse:
    return profile_service.update_profile(current_user, payload, client)

