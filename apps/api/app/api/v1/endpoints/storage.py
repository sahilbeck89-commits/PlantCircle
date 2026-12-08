from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from supabase import Client

from app.core.dependencies import get_current_user, get_user_supabase_client
from app.core.security import AuthenticatedUser
from app.schemas.storage import StorageUploadResponse
from app.services import storage_service

router = APIRouter(prefix="/storage", tags=["Storage"])


@router.post(
    "/{bucket}/upload",
    response_model=StorageUploadResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_file(
    bucket: str,
    file: UploadFile = File(...),
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> StorageUploadResponse:
    return await storage_service.upload_image(current_user, bucket, file, client)


@router.delete("/{bucket}/{file_path:path}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(
    bucket: str,
    file_path: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
    client: Client = Depends(get_user_supabase_client),
) -> Response:
    storage_service.delete_image(current_user, bucket, file_path, client)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

