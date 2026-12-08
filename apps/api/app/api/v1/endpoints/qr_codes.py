from fastapi import APIRouter, Body, Depends, Request, Response, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.rate_limit import client_ip, qr_scan_limiter, qr_water_limiter
from app.core.security import AuthenticatedUser
from app.schemas.qr import (
    PublicQRScanResponse,
    QRCodeCreateRequest,
    QRCodeResponse,
    QRWateringRequest,
    QRWateringResponse,
)
from app.services import qr_service

router = APIRouter(tags=["QR Codes"])


@router.post(
    "/plants/{plant_id}/qr-code",
    response_model=QRCodeResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_plant_qr_code(
    plant_id: str,
    payload: QRCodeCreateRequest | None = Body(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> QRCodeResponse:
    regenerate = payload.regenerate if payload else False
    return qr_service.create_qr_code(current_user, plant_id, regenerate, client)


@router.get("/plants/{plant_id}/qr-code", response_model=QRCodeResponse)
def get_plant_qr_code(
    plant_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> QRCodeResponse:
    return qr_service.get_plant_qr_code(current_user, plant_id, client)


@router.get("/qr/{token}/scan", response_model=PublicQRScanResponse)
def public_scan_qr_code(token: str, request: Request) -> PublicQRScanResponse:
    qr_scan_limiter.check(f"scan:{client_ip(request)}")
    return qr_service.scan_qr_token(token)


@router.post("/qr/{token}/water", response_model=QRWateringResponse)
def authenticated_water_by_qr(
    token: str,
    request: Request,
    payload: QRWateringRequest | None = Body(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> QRWateringResponse:
    qr_water_limiter.check(f"water:{current_user.id}:{client_ip(request)}")
    return qr_service.water_by_qr_token(current_user, token, payload, client)


@router.delete("/qr/{token}", status_code=status.HTTP_204_NO_CONTENT)
def deactivate_qr_code(
    token: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    qr_service.delete_qr_token(current_user, token, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

