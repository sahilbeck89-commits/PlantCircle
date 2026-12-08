from fastapi import APIRouter, Depends, Query, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.plant import (
    PaginatedPlantsResponse,
    PlantCreate,
    PlantResponse,
    PlantUpdate,
    WateringStatus,
)
from app.services import plant_service

router = APIRouter(prefix="/plants", tags=["Plants"])


@router.post("", response_model=PlantResponse, status_code=status.HTTP_201_CREATED)
def create_plant(
    payload: PlantCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PlantResponse:
    return plant_service.create_plant(current_user, payload, client)


@router.get("", response_model=PaginatedPlantsResponse)
def list_plants(
    q: str | None = Query(default=None, max_length=120),
    status_filter: WateringStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PaginatedPlantsResponse:
    return plant_service.list_plants(
        current_user,
        client,
        q=q,
        status_filter=status_filter,
        limit=limit,
        offset=offset,
    )


@router.get("/{plant_id}", response_model=PlantResponse)
def get_plant(
    plant_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PlantResponse:
    return plant_service.get_plant(current_user, plant_id, client)


@router.patch("/{plant_id}", response_model=PlantResponse)
def update_plant(
    plant_id: str,
    payload: PlantUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> PlantResponse:
    return plant_service.update_plant(current_user, plant_id, payload, client)


@router.delete("/{plant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_plant(
    plant_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    plant_service.delete_plant(current_user, plant_id, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

