from datetime import datetime, timedelta, timezone
from typing import Any
from supabase import Client

from app.core.exceptions import DatabaseError, ForbiddenError, NotFoundError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.care_log import CareLogCreate, CareLogResponse, CareLogUpdate
from app.services.plant_service import get_plant, parse_dt


def _to_care_log_response(row: dict[str, Any]) -> CareLogResponse:
    return CareLogResponse(
        id=str(row["id"]),
        plant_id=str(row["plant_id"]),
        user_id=str(row["user_id"]),
        care_type=row["care_type"],
        notes=row.get("notes"),
        completed_at=parse_dt(row["completed_at"]) or datetime.now(timezone.utc),
        created_at=parse_dt(row.get("created_at")),
    )


def create_care_log(
    user: AuthenticatedUser,
    plant_id: str,
    payload: CareLogCreate,
    client: Client,
) -> CareLogResponse:
    plant = get_plant(user, plant_id, client)
    if plant.user_id != user.id:
        raise ForbiddenError("Only the plant owner can add care logs directly")

    completed_at = payload.completed_at or datetime.now(timezone.utc)
    if completed_at.tzinfo is None:
        completed_at = completed_at.replace(tzinfo=timezone.utc)

    try:
        res = (
            client.table("plant_care_logs")
            .insert(
                {
                    "plant_id": plant_id,
                    "user_id": user.id,
                    "care_type": payload.care_type,
                    "notes": payload.notes,
                    "completed_at": completed_at.isoformat(),
                }
            )
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating care log for plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to create care log") from exc

    if not res.data:
        raise DatabaseError("Unable to create care log")

    if payload.care_type == "watering":
        next_watering = completed_at + timedelta(days=plant.watering_interval_days)
        try:
            client.table("plants").update(
                {
                    "last_watered_at": completed_at.isoformat(),
                    "next_watering_at": next_watering.isoformat(),
                }
            ).eq("id", plant_id).eq("user_id", user.id).execute()
        except Exception as exc:
            logger.error("Failed syncing plant watering timestamps for %s: %s", plant_id, type(exc).__name__)
            raise DatabaseError("Care log created but failed syncing plant watering timestamps") from exc

    return _to_care_log_response(res.data[0])


def list_care_logs(
    user: AuthenticatedUser,
    plant_id: str,
    client: Client,
) -> list[CareLogResponse]:
    get_plant(user, plant_id, client)
    try:
        res = (
            client.table("plant_care_logs")
            .select("*")
            .eq("plant_id", plant_id)
            .order("completed_at", desc=True)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed listing care logs for plant %s: %s", plant_id, type(exc).__name__)
        raise DatabaseError("Unable to load care logs") from exc

    return [_to_care_log_response(row) for row in (res.data or [])]


def update_care_log(
    user: AuthenticatedUser,
    log_id: str,
    payload: CareLogUpdate,
    client: Client,
) -> CareLogResponse:
    updates = payload.model_dump(exclude_unset=True)
    if "completed_at" in updates and updates["completed_at"] is not None:
        dt = updates["completed_at"]
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        updates["completed_at"] = dt.isoformat()

    if not updates:
        try:
            existing = (
                client.table("plant_care_logs")
                .select("*")
                .eq("id", log_id)
                .eq("user_id", user.id)
                .maybe_single()
                .execute()
            )
        except Exception as exc:
            raise DatabaseError("Unable to load care log") from exc
        if not existing.data:
            raise NotFoundError("Care log not found")
        return _to_care_log_response(existing.data)

    try:
        res = (
            client.table("plant_care_logs")
            .update(updates)
            .eq("id", log_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed updating care log %s: %s", log_id, type(exc).__name__)
        raise DatabaseError("Unable to update care log") from exc

    if not res.data:
        raise NotFoundError("Care log not found")
    return _to_care_log_response(res.data[0])


def delete_care_log(
    user: AuthenticatedUser,
    log_id: str,
    client: Client,
) -> None:
    try:
        res = (
            client.table("plant_care_logs")
            .delete()
            .eq("id", log_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed deleting care log %s: %s", log_id, type(exc).__name__)
        raise DatabaseError("Unable to delete care log") from exc

    if not res.data:
        raise NotFoundError("Care log not found")

