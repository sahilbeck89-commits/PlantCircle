from datetime import datetime, timedelta, timezone
from typing import Any
from supabase import Client

from app.core.config import Settings, get_settings
from app.core.exceptions import DatabaseError, ForbiddenError, NotFoundError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.plant import (
    PaginatedPlantsResponse,
    PlantCreate,
    PlantResponse,
    PlantUpdate,
    WateringStatus,
)


def parse_dt(value: Any) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str):
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    return None


def compute_watering_status(
    last_watered_at: Any,
    next_watering_at: Any,
    cooldown_hours: int,
) -> WateringStatus:
    now = datetime.now(timezone.utc)
    last_dt = parse_dt(last_watered_at)
    next_dt = parse_dt(next_watering_at)

    if last_dt and cooldown_hours > 0 and last_dt > (now - timedelta(hours=cooldown_hours)):
        return "recently_watered"

    if next_dt:
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        tomorrow_start = today_start + timedelta(days=1)
        if next_dt < today_start:
            return "overdue"
        if next_dt < tomorrow_start:
            return "due_today"

    return "healthy"


def to_plant_response(row: dict[str, Any], cooldown_hours: int) -> PlantResponse:
    qr_token: str | None = None
    qr_rel = row.get("plant_qr_codes")
    if isinstance(qr_rel, dict):
        if qr_rel.get("is_active", True):
            qr_token = qr_rel.get("qr_token")
    elif isinstance(qr_rel, list):
        active_qr = next((q for q in qr_rel if q.get("is_active", True)), None)
        if active_qr:
            qr_token = active_qr.get("qr_token")

    return PlantResponse(
        id=str(row["id"]),
        user_id=str(row["user_id"]),
        plant_name=row["plant_name"],
        species=row.get("species"),
        scientific_name=row.get("scientific_name"),
        description=row.get("description"),
        image_url=row.get("image_url"),
        group_id=str(row["group_id"]) if row.get("group_id") else None,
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
            cooldown_hours,
        ),
        qr_token=qr_token,
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def create_plant(
    user: AuthenticatedUser,
    payload: PlantCreate,
    client: Client,
    settings: Settings | None = None,
) -> PlantResponse:
    cfg = settings or get_settings()
    insert_data = {
        "user_id": user.id,
        "plant_name": payload.plant_name.strip(),
        "species": payload.species,
        "scientific_name": payload.scientific_name,
        "description": payload.description,
        "image_url": payload.image_url,
        "group_id": payload.group_id,
        "location_detail": payload.location_detail,
        "sunlight_requirement": payload.sunlight_requirement,
        "watering_frequency": payload.watering_frequency,
        "watering_interval_days": payload.watering_interval_days,
        "next_watering_at": (
            datetime.now(timezone.utc) + timedelta(days=payload.watering_interval_days)
        ).isoformat(),
    }

    try:
        res = client.table("plants").insert(insert_data).execute()
    except Exception as exc:
        logger.error("Failed to create plant for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to create plant") from exc

    if not res.data:
        raise DatabaseError("Failed to create plant")
    return to_plant_response(res.data[0], cfg.watering_cooldown_hours)


def list_plants(
    user: AuthenticatedUser,
    client: Client,
    q: str | None = None,
    status_filter: WateringStatus | None = None,
    limit: int = 20,
    offset: int = 0,
    settings: Settings | None = None,
) -> PaginatedPlantsResponse:
    cfg = settings or get_settings()
    try:
        res = (
            client.table("plants")
            .select("*, plant_qr_codes(qr_token, is_active)")
            .order("created_at", desc=True)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to list plants for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to load plants") from exc

    items = [to_plant_response(r, cfg.watering_cooldown_hours) for r in (res.data or [])]

    if q:
        needle = q.strip().lower()
        items = [
            p
            for p in items
            if needle in p.plant_name.lower()
            or (p.species and needle in p.species.lower())
            or (p.scientific_name and needle in p.scientific_name.lower())
        ]

    if status_filter:
        items = [p for p in items if p.watering_status == status_filter]

    total = len(items)
    paged = items[offset : offset + limit]
    return PaginatedPlantsResponse(items=paged, total=total, limit=limit, offset=offset)


def get_plant(
    user: AuthenticatedUser,
    plant_id: str,
    client: Client,
    settings: Settings | None = None,
) -> PlantResponse:
    cfg = settings or get_settings()
    try:
        res = (
            client.table("plants")
            .select("*, plant_qr_codes(qr_token, is_active)")
            .eq("id", plant_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to load plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to load plant") from exc

    if not res.data:
        raise NotFoundError("Plant not found")
    return to_plant_response(res.data, cfg.watering_cooldown_hours)


def update_plant(
    user: AuthenticatedUser,
    plant_id: str,
    payload: PlantUpdate,
    client: Client,
    settings: Settings | None = None,
) -> PlantResponse:
    cfg = settings or get_settings()
    existing = get_plant(user, plant_id, client, cfg)
    if existing.user_id != user.id:
        raise ForbiddenError("Only the plant owner can update this plant")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return existing

    try:
        res = (
            client.table("plants")
            .update(updates)
            .eq("id", plant_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to update plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to update plant") from exc

    if not res.data:
        raise NotFoundError("Plant not found")
    return to_plant_response(res.data[0], cfg.watering_cooldown_hours)


def delete_plant(
    user: AuthenticatedUser,
    plant_id: str,
    client: Client,
) -> None:
    existing = get_plant(user, plant_id, client)
    if existing.user_id != user.id:
        raise ForbiddenError("Only the plant owner can delete this plant")

    try:
        res = (
            client.table("plants")
            .delete()
            .eq("id", plant_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to delete plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to delete plant") from exc

    if not res.data:
        raise NotFoundError("Plant not found")

