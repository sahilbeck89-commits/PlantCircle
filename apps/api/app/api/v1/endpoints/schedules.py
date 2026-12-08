from fastapi import APIRouter, Depends, Query, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.schedule import ScheduleCreate, ScheduleResponse, ScheduleUpdate
from app.services import schedule_service

router = APIRouter(tags=["Care Schedules"])


@router.post("/schedules", response_model=ScheduleResponse, status_code=status.HTTP_201_CREATED)
def create_schedule(
    payload: ScheduleCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> ScheduleResponse:
    return schedule_service.create_schedule(current_user, payload, client)


@router.get("/schedules", response_model=list[ScheduleResponse])
def list_schedules(
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[ScheduleResponse]:
    return schedule_service.list_schedules(current_user, client)


@router.get("/schedules/upcoming", response_model=list[ScheduleResponse])
def list_upcoming_schedules(
    days: int = Query(default=7, ge=1, le=90),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[ScheduleResponse]:
    return schedule_service.list_upcoming_schedules(current_user, client, within_days=days)


@router.get("/plants/{plant_id}/schedules", response_model=list[ScheduleResponse])
def list_plant_schedules(
    plant_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> list[ScheduleResponse]:
    return schedule_service.list_schedules(current_user, client, plant_id=plant_id)


@router.get("/schedules/{schedule_id}", response_model=ScheduleResponse)
def get_schedule(
    schedule_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> ScheduleResponse:
    return schedule_service.get_schedule(current_user, schedule_id, client)


@router.patch("/schedules/{schedule_id}", response_model=ScheduleResponse)
def update_schedule(
    schedule_id: str,
    payload: ScheduleUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> ScheduleResponse:
    return schedule_service.update_schedule(current_user, schedule_id, payload, client)


@router.delete("/schedules/{schedule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_schedule(
    schedule_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    schedule_service.delete_schedule(current_user, schedule_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

