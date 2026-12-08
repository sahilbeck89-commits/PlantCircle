from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.core.dependencies import get_current_user
from app.core.security import AuthenticatedUser
from app.schemas.common import AuthHealthResponse
from app.schemas.profile import AuthMeResponse

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.get("/health", response_model=AuthHealthResponse)
def auth_health(settings: Settings = Depends(get_settings)) -> AuthHealthResponse:
    return AuthHealthResponse(
        status="ok",
        supabase_auth_configured=settings.is_supabase_configured,
    )


@router.get("/me", response_model=AuthMeResponse)
def read_auth_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthMeResponse:
    return AuthMeResponse(id=current_user.id, email=current_user.email)

