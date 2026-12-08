from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.plant import WateringStatus


class QRCodeCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    regenerate: bool = False


class QRCodeResponse(BaseModel):
    id: str
    plant_id: str
    owner_id: str
    qr_token: str
    is_active: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PublicQRScanResponse(BaseModel):
    plant_id: str
    qr_token: str
    plant_name: str
    species: str | None = None
    scientific_name: str | None = None
    description: str | None = None
    image_url: str | None = None
    group_name: str | None = None
    location_detail: str | None = None
    sunlight_requirement: str | None = None
    watering_frequency: str | None = None
    watering_interval_days: int = 7
    last_watered_at: datetime | None = None
    last_watered_by: str | None = None
    next_watering_at: datetime | None = None
    watering_status: WateringStatus = "healthy"


class QRWateringRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    notes: str | None = Field(default=None, max_length=500)


class QRWateringResponse(BaseModel):
    status: str
    message: str
    plant_id: str
    qr_token: str
    plant_name: str
    last_watered_at: datetime
    last_watered_by: str
    next_watering_at: datetime
    care_log_id: str

