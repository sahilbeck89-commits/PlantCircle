from fastapi import APIRouter, Depends, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.care_log import CareLogCreate, CareLogResponse, CareLogUpdate
from app.services import care_log_service

router = APIRouter(tags=["Care Logs"])


@router.post(
    "/plants/{plant_id}/care-logs",
    response_model=CareLogResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_plant_care_log(
    plant_id: str,
    payload: CareLogCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> CareLogResponse:
    return care_log_service.create_care_log(current_user, plant_id, payload, client)


@router.get("/plants/{plant_id}/care-logs", response_model=list[CareLogResponse])
def list_plant_care_logs(
    plant_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[CareLogResponse]:
    return care_log_service.list_care_logs(current_user, plant_id, client)


@router.patch("/care-logs/{log_id}", response_model=CareLogResponse)
def update_care_log(
    log_id: str,
    payload: CareLogUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> CareLogResponse:
    return care_log_service.update_care_log(current_user, log_id, payload, client)


@router.delete("/care-logs/{log_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_care_log(
    log_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    care_log_service.delete_care_log(current_user, log_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

