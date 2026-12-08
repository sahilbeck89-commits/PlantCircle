from typing import Any
from supabase import Client

from app.core.exceptions import (
    ConflictError,
    DatabaseError,
    ForbiddenError,
    NotFoundError,
)
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.group import (
    GroupCreate,
    GroupMemberResponse,
    GroupMemberRoleUpdate,
    GroupResponse,
    GroupUpdate,
)
from app.services.plant_service import parse_dt


def _to_group_response(row: dict[str, Any]) -> GroupResponse:
    return GroupResponse(
        id=str(row["id"]),
        name=row["name"],
        description=row.get("description"),
        cover_image=row.get("cover_image"),
        created_by=str(row["created_by"]),
        visibility=row.get("visibility", "public"),
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def _to_member_response(row: dict[str, Any]) -> GroupMemberResponse:
    return GroupMemberResponse(
        id=str(row["id"]),
        group_id=str(row["group_id"]),
        user_id=str(row["user_id"]),
        role=row["role"],
        joined_at=parse_dt(row.get("joined_at")),
    )


def _require_group_admin(user: AuthenticatedUser, group_id: str, client: Client) -> None:
    try:
        res = (
            client.table("group_members")
            .select("role")
            .eq("group_id", group_id)
            .eq("user_id", user.id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed checking group admin role: %s", type(exc).__name__)
        raise DatabaseError("Unable to verify group permissions") from exc

    if not res.data or res.data.get("role") != "admin":
        raise ForbiddenError("Only group admins can perform this action")


def create_group(
    user: AuthenticatedUser,
    payload: GroupCreate,
    client: Client,
) -> GroupResponse:
    try:
        res = (
            client.table("groups")
            .insert(
                {
                    "name": payload.name.strip(),
                    "description": payload.description,
                    "cover_image": payload.cover_image,
                    "created_by": user.id,
                    "visibility": payload.visibility,
                }
            )
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating group for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to create group") from exc

    if not res.data:
        raise DatabaseError("Unable to create group")
    return _to_group_response(res.data[0])


def list_groups(client: Client) -> list[GroupResponse]:
    try:
        res = client.table("groups").select("*").order("created_at", desc=True).execute()
    except Exception as exc:
        logger.error("Failed listing groups: %s", type(exc).__name__)
        raise DatabaseError("Unable to load groups") from exc

    return [_to_group_response(row) for row in (res.data or [])]


def get_group(group_id: str, client: Client) -> GroupResponse:
    try:
        res = (
            client.table("groups")
            .select("*")
            .eq("id", group_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed loading group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to load group") from exc

    if not res.data:
        raise NotFoundError("Group not found")
    return _to_group_response(res.data)


def update_group(
    user: AuthenticatedUser,
    group_id: str,
    payload: GroupUpdate,
    client: Client,
) -> GroupResponse:
    existing = get_group(group_id, client)
    _require_group_admin(user, group_id, client)

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return existing

    try:
        res = client.table("groups").update(updates).eq("id", group_id).execute()
    except Exception as exc:
        logger.error("Failed updating group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to update group") from exc

    if not res.data:
        raise NotFoundError("Group not found")
    return _to_group_response(res.data[0])


def delete_group(
    user: AuthenticatedUser,
    group_id: str,
    client: Client,
) -> None:
    get_group(group_id, client)
    _require_group_admin(user, group_id, client)

    try:
        res = client.table("groups").delete().eq("id", group_id).execute()
    except Exception as exc:
        logger.error("Failed deleting group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to delete group") from exc

    if not res.data:
        raise NotFoundError("Group not found")


def join_group(
    user: AuthenticatedUser,
    group_id: str,
    client: Client,
) -> GroupMemberResponse:
    group = get_group(group_id, client)
    if group.visibility != "public":
        raise ForbiddenError("Private groups require an admin invitation")

    try:
        existing = (
            client.table("group_members")
            .select("*")
            .eq("group_id", group_id)
            .eq("user_id", user.id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to check existing membership") from exc

    if existing.data:
        raise ConflictError("You are already a member of this group")

    try:
        res = (
            client.table("group_members")
            .insert({"group_id": group_id, "user_id": user.id, "role": "member"})
            .execute()
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "duplicate" in msg or "unique" in msg:
            raise ConflictError("You are already a member of this group") from exc
        logger.error("Failed joining group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to join group") from exc

    if not res.data:
        raise DatabaseError("Unable to join group")
    return _to_member_response(res.data[0])


def leave_group(
    user: AuthenticatedUser,
    group_id: str,
    client: Client,
) -> None:
    try:
        res = (
            client.table("group_members")
            .delete()
            .eq("group_id", group_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed leaving group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to leave group") from exc

    if not res.data:
        raise NotFoundError("Membership not found")


def list_group_members(
    group_id: str,
    client: Client,
) -> list[GroupMemberResponse]:
    get_group(group_id, client)
    try:
        res = (
            client.table("group_members")
            .select("*")
            .eq("group_id", group_id)
            .order("joined_at", desc=False)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed listing members for group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to load group members") from exc

    return [_to_member_response(row) for row in (res.data or [])]


def update_member_role(
    user: AuthenticatedUser,
    group_id: str,
    target_user_id: str,
    payload: GroupMemberRoleUpdate,
    client: Client,
) -> GroupMemberResponse:
    get_group(group_id, client)
    _require_group_admin(user, group_id, client)

    try:
        res = (
            client.table("group_members")
            .update({"role": payload.role})
            .eq("group_id", group_id)
            .eq("user_id", target_user_id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed updating role in group %s: %s", group_id, type(exc).__name__)
        raise DatabaseError("Unable to update member role") from exc

    if not res.data:
        raise NotFoundError("Group member not found")
    return _to_member_response(res.data[0])

