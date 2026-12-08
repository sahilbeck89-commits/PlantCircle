from datetime import datetime, timedelta, timezone
from typing import Any
from supabase import Client

from app.core.exceptions import ConflictError, DatabaseError, ForbiddenError, NotFoundError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.schedule import ScheduleCreate, ScheduleResponse, ScheduleUpdate
from app.services.plant_service import get_plant, parse_dt


def _to_schedule_response(row: dict[str, Any]) -> ScheduleResponse:
    return ScheduleResponse(
        id=str(row["id"]),
        plant_id=str(row["plant_id"]),
        user_id=str(row["user_id"]),
        care_type=row["care_type"],
        frequency_days=int(row["frequency_days"]),
        next_due_at=parse_dt(row["next_due_at"]) or datetime.now(timezone.utc),
        reminder_enabled=bool(row.get("reminder_enabled", True)),
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def create_schedule(
    user: AuthenticatedUser,
    payload: ScheduleCreate,
    client: Client,
) -> ScheduleResponse:
    plant = get_plant(user, payload.plant_id, client)
    if plant.user_id != user.id:
        raise ForbiddenError("Only the plant owner can create care schedules")

    # Prevent duplicate schedule of the same care_type for the same plant
    try:
        dup = (
            client.table("care_schedules")
            .select("id")
            .eq("plant_id", payload.plant_id)
            .eq("care_type", payload.care_type)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed checking duplicate schedule: %s", type(exc).__name__)
        raise DatabaseError("Unable to validate schedule") from exc

    if dup and dup.data:
        raise ConflictError(
            f"A {payload.care_type} schedule already exists for this plant"
        )

    now = datetime.now(timezone.utc)
    next_due = payload.next_due_at or (now + timedelta(days=payload.frequency_days))
    if next_due.tzinfo is None:
        next_due = next_due.replace(tzinfo=timezone.utc)

    try:
        res = (
            client.table("care_schedules")
            .insert(
                {
                    "plant_id": payload.plant_id,
                    "user_id": user.id,
                    "care_type": payload.care_type,
                    "frequency_days": payload.frequency_days,
                    "next_due_at": next_due.astimezone(timezone.utc).isoformat(),
                    "reminder_enabled": payload.reminder_enabled,
                }
            )
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating schedule: %s", type(exc).__name__)
        raise DatabaseError("Unable to create care schedule") from exc

    if not res or not res.data:
        raise DatabaseError("Unable to create care schedule")
    return _to_schedule_response(res.data[0])


def list_schedules(
    user: AuthenticatedUser,
    client: Client,
    plant_id: str | None = None,
) -> list[ScheduleResponse]:
    try:
        query = client.table("care_schedules").select("*").eq("user_id", user.id)
        if plant_id:
            query = query.eq("plant_id", plant_id)
        res = query.order("next_due_at", desc=False).execute()
    except Exception as exc:
        logger.error("Failed listing schedules: %s", type(exc).__name__)
        raise DatabaseError("Unable to load care schedules") from exc

    return [_to_schedule_response(r) for r in (res.data or [])]


def list_upcoming_schedules(
    user: AuthenticatedUser,
    client: Client,
    within_days: int = 7,
) -> list[ScheduleResponse]:
    cutoff = datetime.now(timezone.utc) + timedelta(days=within_days)
    schedules = list_schedules(user, client)
    return [
        s
        for s in schedules
        if s.reminder_enabled and s.next_due_at <= cutoff
    ]


def get_schedule(
    user: AuthenticatedUser,
    schedule_id: str,
    client: Client,
) -> ScheduleResponse:
    try:
        res = (
            client.table("care_schedules")
            .select("*")
            .eq("id", schedule_id)
            .eq("user_id", user.id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed loading schedule %s: %s", schedule_id, type(exc).__name__)
        raise DatabaseError("Unable to load care schedule") from exc

    if not res or not res.data:
        raise NotFoundError("Care schedule not found")
    return _to_schedule_response(res.data)


def update_schedule(
    user: AuthenticatedUser,
    schedule_id: str,
    payload: ScheduleUpdate,
    client: Client,
) -> ScheduleResponse:
    existing = get_schedule(user, schedule_id, client)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return existing

    if "next_due_at" in updates and updates["next_due_at"] is not None:
        dt = updates["next_due_at"]
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        updates["next_due_at"] = dt.astimezone(timezone.utc).isoformat()
    elif "frequency_days" in updates and updates["frequency_days"] is not None:
        updates["next_due_at"] = (
            datetime.now(timezone.utc) + timedelta(days=int(updates["frequency_days"]))
        ).isoformat()

    try:
        res = (
            client.table("care_schedules")
            .update(updates)
            .eq("id", schedule_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed updating schedule %s: %s", schedule_id, type(exc).__name__)
        raise DatabaseError("Unable to update care schedule") from exc

    if not res or not res.data:
        raise NotFoundError("Care schedule not found")
    return _to_schedule_response(res.data[0])


def delete_schedule(
    user: AuthenticatedUser,
    schedule_id: str,
    client: Client,
) -> None:
    get_schedule(user, schedule_id, client)
    try:
        res = (
            client.table("care_schedules")
            .delete()
            .eq("id", schedule_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed deleting schedule %s: %s", schedule_id, type(exc).__name__)
        raise DatabaseError("Unable to delete care schedule") from exc

    if not res or not res.data:
        raise NotFoundError("Care schedule not found")

