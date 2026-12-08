from supabase import Client

from app.core.exceptions import ConflictError, DatabaseError, NotFoundError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.profile import ProfileResponse, ProfileUpdate


def get_profile(user: AuthenticatedUser, client: Client) -> ProfileResponse:
    """Fetch the authenticated user's profile under RLS."""
    try:
        result = (
            client.table("profiles")
            .select("id, username, full_name, avatar_url, bio, location, created_at, updated_at")
            .eq("id", user.id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed to fetch profile for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to load user profile") from exc

    if not result.data:
        raise NotFoundError("Profile not found")

    row = result.data
    return ProfileResponse(
        id=str(row["id"]),
        username=row.get("username"),
        full_name=row.get("full_name") or "",
        avatar_url=row.get("avatar_url"),
        bio=row.get("bio"),
        location=row.get("location"),
        created_at=row.get("created_at"),
        updated_at=row.get("updated_at"),
    )


def update_profile(
    user: AuthenticatedUser,
    payload: ProfileUpdate,
    client: Client,
) -> ProfileResponse:
    """Update only the authenticated user's own profile under RLS."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return get_profile(user, client)

    try:
        result = (
            client.table("profiles")
            .update(updates)
            .eq("id", user.id)
            .execute()
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "duplicate" in msg or "unique" in msg:
            raise ConflictError("Username is already taken") from exc
        logger.error("Failed to update profile for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to update user profile") from exc

    if not result.data:
        raise NotFoundError("Profile not found")

    row = result.data[0]
    return ProfileResponse(
        id=str(row["id"]),
        username=row.get("username"),
        full_name=row.get("full_name") or "",
        avatar_url=row.get("avatar_url"),
        bio=row.get("bio"),
        location=row.get("location"),
        created_at=row.get("created_at"),
        updated_at=row.get("updated_at"),
    )
