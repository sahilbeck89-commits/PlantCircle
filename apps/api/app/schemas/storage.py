from typing import Literal
from pydantic import BaseModel

StorageBucket = Literal["avatars", "plant-images", "group-covers", "community-posts"]


class StorageUploadResponse(BaseModel):
    bucket: StorageBucket
    path: str
    public_url: str
    content_type: str
    size_bytes: int

