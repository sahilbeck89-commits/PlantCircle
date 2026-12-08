import secrets
from typing import Any
from supabase import Client

from app.core.config import Settings, get_settings
from app.core.exceptions import (
    ConflictError,
    DatabaseError,
    ForbiddenError,
    NotFoundError,
)
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.db.supabase import create_public_supabase_client
from app.schemas.qr import (
    PublicQRScanResponse,
    QRCodeResponse,
    QRWateringRequest,
    QRWateringResponse,
)
from app.services.plant_service import compute_watering_status, get_plant, parse_dt


def _to_qr_response(row: dict[str, Any]) -> QRCodeResponse:
    return QRCodeResponse(
        id=str(row["id"]),
        plant_id=str(row["plant_id"]),
        owner_id=str(row["owner_id"]),
        qr_token=str(row["qr_token"]),
        is_active=bool(row.get("is_active", True)),
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def create_qr_code(
    user: AuthenticatedUser,
    plant_id: str,
    regenerate: bool,
    client: Client,
) -> QRCodeResponse:
    plant = get_plant(user, plant_id, client)
    if plant.user_id != user.id:
        raise ForbiddenError("Only the plant owner can manage QR codes")

    try:
        existing_res = (
            client.table("plant_qr_codes")
            .select("*")
            .eq("plant_id", plant_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed checking existing QR for plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to inspect existing QR code") from exc

    existing = existing_res.data if existing_res else None
    new_token = secrets.token_hex(24)

    if existing:
        if existing.get("is_active") and not regenerate:
            raise ConflictError("An active QR code already exists for this plant")

        try:
            updated = (
                client.table("plant_qr_codes")
                .update({"qr_token": new_token, "is_active": True})
                .eq("id", existing["id"])
                .eq("owner_id", user.id)
                .execute()
            )
        except Exception as exc:
            logger.error("Failed regenerating QR for plant %s: %s", plant_id, type(exc).__name__)
            raise DatabaseError("Unable to regenerate QR code") from exc

        if not updated.data:
            raise DatabaseError("Unable to regenerate QR code")
        return _to_qr_response(updated.data[0])

    try:
        inserted = (
            client.table("plant_qr_codes")
            .insert(
                {
                    "plant_id": plant_id,
                    "owner_id": user.id,
                    "qr_token": new_token,
                    "is_active": True,
                }
            )
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating QR for plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to create QR code") from exc

    if not inserted.data:
        raise DatabaseError("Unable to create QR code")
    return _to_qr_response(inserted.data[0])


def get_plant_qr_code(
    user: AuthenticatedUser,
    plant_id: str,
    client: Client,
) -> QRCodeResponse:
    plant = get_plant(user, plant_id, client)
    if plant.user_id != user.id:
        raise ForbiddenError("Only the plant owner can view QR management details")

    try:
        res = (
            client.table("plant_qr_codes")
            .select("*")
            .eq("plant_id", plant_id)
            .eq("is_active", True)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed fetching QR for plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to load QR code") from exc

    if not res or not res.data:
        raise NotFoundError("Active QR code not found for this plant")
    return _to_qr_response(res.data)


def scan_qr_token(
    qr_token: str,
    settings: Settings | None = None,
) -> PublicQRScanResponse:
    token = qr_token.strip()
    if not token:
        raise NotFoundError("QR code not found")

    cfg = settings or get_settings()
    try:
        public_client = create_public_supabase_client(cfg)
        res = public_client.rpc("get_public_plant_by_qr_token", {"p_qr_token": token}).execute()
    except Exception as exc:
        logger.error("Public QR scan failed: %s", type(exc).__name__)
        raise DatabaseError("Unable to load public plant care card") from exc

    rows = res.data or []
    if not rows:
        raise NotFoundError("Plant care card not found or QR code is inactive")

    row = rows[0]
    return PublicQRScanResponse(
        plant_id=str(row["plant_id"]),
        qr_token=str(row["qr_token"]),
        plant_name=row["plant_name"],
        species=row.get("species"),
        scientific_name=row.get("scientific_name"),
        description=row.get("description"),
        image_url=row.get("image_url"),
        group_name=row.get("group_name"),
        location_detail=row.get("location_detail"),
        sunlight_requirement=row.get("sunlight_requirement"),
        watering_frequency=row.get("watering_frequency"),
        watering_interval_days=row.get("watering_interval_days") or 7,
        last_watered_at=parse_dt(row.get("last_watered_at")),
        last_watered_by=row.get("last_watered_by"),
        next_watering_at=parse_dt(row.get("next_watering_at")),
        watering_status=compute_watering_status(
            row.get("last_watered_at"),
            row.get("next_watering_at"),
            cfg.watering_cooldown_hours,
        ),
    )


def water_by_qr_token(
    user: AuthenticatedUser,
    qr_token: str,
    payload: QRWateringRequest | None,
    client: Client,
    settings: Settings | None = None,
) -> QRWateringResponse:
    token = qr_token.strip()
    if not token:
        raise NotFoundError("QR code not found")

    cfg = settings or get_settings()
    notes = payload.notes.strip() if payload and payload.notes else None

    try:
        res = client.rpc(
            "record_authenticated_watering_by_qr_token",
            {
                "p_qr_token": token,
                "p_notes": notes,
                "p_cooldown_hours": cfg.watering_cooldown_hours,
            },
        ).execute()
    except Exception as exc:
        logger.error("Authenticated QR watering failed for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to record watering") from exc

    rows = res.data or []
    if not rows:
        raise NotFoundError("Plant care card not found or QR code is inactive")

    row = rows[0]
    outcome = row.get("status")

    if outcome == "not_found":
        raise NotFoundError("Plant care card not found or QR code is inactive")
    if outcome == "forbidden":
        raise ForbiddenError("You are not authorized to record care for this plant")
    if outcome == "cooldown_active":
        raise ConflictError(
            f"{row.get('plant_name') or 'This plant'} was already watered within the last {cfg.watering_cooldown_hours} hours."
        )

    return QRWateringResponse(
        status="watered",
        message=f"Watering recorded for {row['plant_name']}.",
        plant_id=str(row["plant_id"]),
        qr_token=str(row["qr_token"]),
        plant_name=row["plant_name"],
        last_watered_at=parse_dt(row["last_watered_at"]),
        last_watered_by=row.get("last_watered_by") or "Community Member",
        next_watering_at=parse_dt(row["next_watering_at"]),
        care_log_id=str(row["care_log_id"]),
    )


def delete_qr_token(
    user: AuthenticatedUser,
    qr_token: str,
    client: Client,
) -> None:
    token = qr_token.strip()
    if not token:
        raise NotFoundError("QR code not found")

    try:
        res = (
            client.table("plant_qr_codes")
            .update({"is_active": False})
            .eq("qr_token", token)
            .eq("owner_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed deactivating QR token: %s", type(exc).__name__)
        raise DatabaseError("Unable to deactivate QR code") from exc

    if not res or not res.data:
        raise NotFoundError("QR code not found or not owned by user")

