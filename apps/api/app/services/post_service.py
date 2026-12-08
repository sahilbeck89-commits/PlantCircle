from typing import Any
from supabase import Client

from app.core.exceptions import ConflictError, DatabaseError, ForbiddenError, NotFoundError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.community import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    LikeResponse,
    LikesSummaryResponse,
    PaginatedPostsResponse,
    PostCreate,
    PostResponse,
    PostType,
    PostUpdate,
)
from app.services.plant_service import parse_dt


def _count_map(rows: list[dict[str, Any]], key: str = "post_id") -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        pid = str(row.get(key, ""))
        if pid:
            counts[pid] = counts.get(pid, 0) + 1
    return counts


def _to_post_response(
    row: dict[str, Any],
    like_count: int = 0,
    comment_count: int = 0,
) -> PostResponse:
    return PostResponse(
        id=str(row["id"]),
        user_id=str(row["user_id"]),
        group_id=str(row["group_id"]) if row.get("group_id") else None,
        title=row["title"],
        content=row["content"],
        image_url=row.get("image_url"),
        post_type=row.get("post_type", "discussion"),
        like_count=like_count,
        comment_count=comment_count,
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def _to_comment_response(row: dict[str, Any]) -> CommentResponse:
    return CommentResponse(
        id=str(row["id"]),
        post_id=str(row["post_id"]),
        user_id=str(row["user_id"]),
        content=row["content"],
        created_at=parse_dt(row.get("created_at")),
        updated_at=parse_dt(row.get("updated_at")),
    )


def create_post(user: AuthenticatedUser, payload: PostCreate, client: Client) -> PostResponse:
    try:
        res = (
            client.table("community_posts")
            .insert(
                {
                    "user_id": user.id,
                    "group_id": payload.group_id,
                    "title": payload.title.strip(),
                    "content": payload.content.strip(),
                    "image_url": payload.image_url,
                    "post_type": payload.post_type,
                }
            )
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating post for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to create post") from exc

    if not res or not res.data:
        raise ForbiddenError("You do not have permission to post in this group")
    return _to_post_response(res.data[0])


def list_posts(
    client: Client,
    post_type: PostType | None = None,
    group_id: str | None = None,
    q: str | None = None,
    sort: str = "newest",
    limit: int = 20,
    offset: int = 0,
) -> PaginatedPostsResponse:
    try:
        posts_res = (
            client.table("community_posts")
            .select("*")
            .order("created_at", desc=(sort != "oldest"))
            .execute()
        )
        likes_res = client.table("post_likes").select("post_id").execute()
        comments_res = client.table("post_comments").select("post_id").execute()
    except Exception as exc:
        logger.error("Failed listing posts: %s", type(exc).__name__)
        raise DatabaseError("Unable to load community posts") from exc

    like_counts = _count_map(likes_res.data or [])
    comment_counts = _count_map(comments_res.data or [])

    items = [
        _to_post_response(
            r,
            like_count=like_counts.get(str(r["id"]), 0),
            comment_count=comment_counts.get(str(r["id"]), 0),
        )
        for r in (posts_res.data or [])
    ]

    if post_type:
        items = [p for p in items if p.post_type == post_type]
    if group_id:
        items = [p for p in items if p.group_id == group_id]
    if q:
        needle = q.strip().lower()
        items = [
            p
            for p in items
            if needle in p.title.lower() or needle in p.content.lower()
        ]

    total = len(items)
    return PaginatedPostsResponse(
        items=items[offset : offset + limit],
        total=total,
        limit=limit,
        offset=offset,
    )


def get_post(post_id: str, client: Client) -> PostResponse:
    try:
        res = (
            client.table("community_posts")
            .select("*")
            .eq("id", post_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        logger.error("Failed loading post %s: %s", post_id, type(exc).__name__)
        raise DatabaseError("Unable to load post") from exc

    if not res or not res.data:
        raise NotFoundError("Post not found")

    likes_res = client.table("post_likes").select("id").eq("post_id", post_id).execute()
    comments_res = client.table("post_comments").select("id").eq("post_id", post_id).execute()
    return _to_post_response(
        res.data,
        like_count=len(likes_res.data or []),
        comment_count=len(comments_res.data or []),
    )


def update_post(
    user: AuthenticatedUser,
    post_id: str,
    payload: PostUpdate,
    client: Client,
) -> PostResponse:
    existing = get_post(post_id, client)
    if existing.user_id != user.id:
        raise ForbiddenError("Only the post author can edit this post")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return existing

    try:
        res = (
            client.table("community_posts")
            .update(updates)
            .eq("id", post_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed updating post %s: %s", post_id, type(exc).__name__)
        raise DatabaseError("Unable to update post") from exc

    if not res or not res.data:
        raise NotFoundError("Post not found")
    return _to_post_response(
        res.data[0],
        like_count=existing.like_count,
        comment_count=existing.comment_count,
    )


def delete_post(user: AuthenticatedUser, post_id: str, client: Client) -> None:
    existing = get_post(post_id, client)
    if existing.user_id != user.id:
        raise ForbiddenError("Only the post author can delete this post")

    try:
        res = (
            client.table("community_posts")
            .delete()
            .eq("id", post_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed deleting post %s: %s", post_id, type(exc).__name__)
        raise DatabaseError("Unable to delete post") from exc

    if not res or not res.data:
        raise NotFoundError("Post not found")


def create_comment(
    user: AuthenticatedUser,
    post_id: str,
    payload: CommentCreate,
    client: Client,
) -> CommentResponse:
    get_post(post_id, client)
    try:
        res = (
            client.table("post_comments")
            .insert({"post_id": post_id, "user_id": user.id, "content": payload.content.strip()})
            .execute()
        )
    except Exception as exc:
        logger.error("Failed creating comment on post %s: %s", post_id, type(exc).__name__)
        raise DatabaseError("Unable to create comment") from exc

    if not res or not res.data:
        raise ForbiddenError("Unable to comment on this post")
    return _to_comment_response(res.data[0])


def list_comments(post_id: str, client: Client) -> list[CommentResponse]:
    get_post(post_id, client)
    try:
        res = (
            client.table("post_comments")
            .select("*")
            .eq("post_id", post_id)
            .order("created_at", desc=False)
            .execute()
        )
    except Exception as exc:
        logger.error("Failed listing comments for post %s: %s", post_id, type(exc).__name__)
        raise DatabaseError("Unable to load comments") from exc

    return [_to_comment_response(r) for r in (res.data or [])]


def update_comment(
    user: AuthenticatedUser,
    comment_id: str,
    payload: CommentUpdate,
    client: Client,
) -> CommentResponse:
    try:
        existing_res = (
            client.table("post_comments")
            .select("*")
            .eq("id", comment_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to load comment") from exc

    if not existing_res or not existing_res.data:
        raise NotFoundError("Comment not found")
    if str(existing_res.data["user_id"]) != user.id:
        raise ForbiddenError("Only the comment author can edit this comment")

    try:
        res = (
            client.table("post_comments")
            .update({"content": payload.content.strip()})
            .eq("id", comment_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to update comment") from exc

    if not res or not res.data:
        raise NotFoundError("Comment not found")
    return _to_comment_response(res.data[0])


def delete_comment(user: AuthenticatedUser, comment_id: str, client: Client) -> None:
    try:
        existing_res = (
            client.table("post_comments")
            .select("id, user_id")
            .eq("id", comment_id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to load comment") from exc

    if not existing_res or not existing_res.data:
        raise NotFoundError("Comment not found")
    if str(existing_res.data["user_id"]) != user.id:
        raise ForbiddenError("Only the comment author can delete this comment")

    try:
        res = (
            client.table("post_comments")
            .delete()
            .eq("id", comment_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to delete comment") from exc

    if not res or not res.data:
        raise NotFoundError("Comment not found")


def like_post(user: AuthenticatedUser, post_id: str, client: Client) -> LikeResponse:
    get_post(post_id, client)
    try:
        existing = (
            client.table("post_likes")
            .select("id")
            .eq("post_id", post_id)
            .eq("user_id", user.id)
            .maybe_single()
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to verify like state") from exc

    if existing and existing.data:
        raise ConflictError("You have already liked this post")

    try:
        res = (
            client.table("post_likes")
            .insert({"post_id": post_id, "user_id": user.id})
            .execute()
        )
    except Exception as exc:
        msg = str(exc).lower()
        if "duplicate" in msg or "unique" in msg:
            raise ConflictError("You have already liked this post") from exc
        raise DatabaseError("Unable to like post") from exc

    if not res or not res.data:
        raise DatabaseError("Unable to like post")
    row = res.data[0]
    return LikeResponse(
        id=str(row["id"]),
        post_id=str(row["post_id"]),
        user_id=str(row["user_id"]),
        created_at=parse_dt(row.get("created_at")),
    )


def unlike_post(user: AuthenticatedUser, post_id: str, client: Client) -> None:
    get_post(post_id, client)
    try:
        res = (
            client.table("post_likes")
            .delete()
            .eq("post_id", post_id)
            .eq("user_id", user.id)
            .execute()
        )
    except Exception as exc:
        raise DatabaseError("Unable to unlike post") from exc

    if not res or not res.data:
        raise NotFoundError("Like not found")


def get_post_likes(
    user: AuthenticatedUser, post_id: str, client: Client
) -> LikesSummaryResponse:
    get_post(post_id, client)
    try:
        res = client.table("post_likes").select("user_id").eq("post_id", post_id).execute()
    except Exception as exc:
        raise DatabaseError("Unable to load likes") from exc

    rows = res.data or []
    return LikesSummaryResponse(
        post_id=post_id,
        count=len(rows),
        liked_by_me=any(str(r.get("user_id")) == user.id for r in rows),
    )

