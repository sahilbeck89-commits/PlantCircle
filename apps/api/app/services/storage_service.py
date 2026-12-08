from pathlib import PurePosixPath
import uuid
from fastapi import UploadFile
from supabase import Client

from app.core.exceptions import BadRequestError, DatabaseError, ForbiddenError
from app.core.logging import logger
from app.core.security import AuthenticatedUser
from app.schemas.storage import StorageBucket, StorageUploadResponse

ALLOWED_BUCKETS: set[str] = {"avatars", "plant-images", "group-covers", "community-posts"}
ALLOWED_CONTENT_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
BUCKET_MAX_BYTES: dict[str, int] = {
    "avatars": 5 * 1024 * 1024,          # 5 MiB
    "plant-images": 10 * 1024 * 1024,    # 10 MiB
    "group-covers": 10 * 1024 * 1024,    # 10 MiB
    "community-posts": 10 * 1024 * 1024, # 10 MiB
}


def _validate_bucket(bucket: str) -> StorageBucket:
    if bucket not in ALLOWED_BUCKETS:
        raise BadRequestError("Unsupported storage bucket")
    return bucket  # type: ignore[return-value]


async def upload_image(
    user: AuthenticatedUser,
    bucket: str,
    file: UploadFile,
    client: Client,
) -> StorageUploadResponse:
    valid_bucket = _validate_bucket(bucket)
    content_type = (file.content_type or "").lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise BadRequestError("Only JPEG, PNG, and WebP images are allowed")

    data = await file.read()
    size_bytes = len(data)
    if size_bytes == 0:
        raise BadRequestError("Uploaded file is empty")

    max_bytes = BUCKET_MAX_BYTES[valid_bucket]
    if size_bytes > max_bytes:
        raise BadRequestError(
            f"File exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MiB"
        )

    ext = ALLOWED_CONTENT_TYPES[content_type]
    # Safe, ownership-scoped path matching RLS: {auth.uid()}/{uuid}.{ext}
    object_path = f"{user.id}/{uuid.uuid4().hex}{ext}"

    try:
        storage_bucket = client.storage.from_(valid_bucket)
        storage_bucket.upload(
            path=object_path,
            file=data,
            file_options={"content-type": content_type, "upsert": "false"},
        )
        public_url = storage_bucket.get_public_url(object_path)
    except Exception as exc:
        logger.error("Storage upload failed for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to upload image") from exc

    return StorageUploadResponse(
        bucket=valid_bucket,
        path=object_path,
        public_url=str(public_url),
        content_type=content_type,
        size_bytes=size_bytes,
    )


def delete_image(
    user: AuthenticatedUser,
    bucket: str,
    file_path: str,
    client: Client,
) -> None:
    valid_bucket = _validate_bucket(bucket)
    normalized = str(PurePosixPath(file_path)).lstrip("/")

    # Enforce {auth.uid()}/ folder ownership before invoking storage delete
    if not normalized.startswith(f"{user.id}/") or ".." in normalized:
        raise ForbiddenError("You can only delete files inside your own folder")

    try:
        client.storage.from_(valid_bucket).remove([normalized])
    except Exception as exc:
        logger.error("Storage delete failed for user %s: %s", user.id, type(exc).__name__)
        raise DatabaseError("Unable to delete image") from exc

