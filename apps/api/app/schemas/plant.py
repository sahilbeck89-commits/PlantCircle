from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

WateringStatus = Literal["overdue", "due_today", "healthy", "recently_watered"]


class PlantCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plant_name: str = Field(..., min_length=1, max_length=120)
    species: str | None = Field(default=None, max_length=120)
    scientific_name: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    image_url: str | None = Field(default=None, max_length=500)
    group_id: str | None = None
    location_detail: str | None = Field(default=None, max_length=200)
    sunlight_requirement: str | None = Field(default=None, max_length=200)
    watering_frequency: str | None = Field(default=None, max_length=200)
    watering_interval_days: int = Field(default=7, ge=1, le=365)


class PlantUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plant_name: str | None = Field(default=None, min_length=1, max_length=120)
    species: str | None = Field(default=None, max_length=120)
    scientific_name: str | None = Field(default=None, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    image_url: str | None = Field(default=None, max_length=500)
    group_id: str | None = None
    location_detail: str | None = Field(default=None, max_length=200)
    sunlight_requirement: str | None = Field(default=None, max_length=200)
    watering_frequency: str | None = Field(default=None, max_length=200)
    watering_interval_days: int | None = Field(default=None, ge=1, le=365)


class PlantResponse(BaseModel):
    id: str
    user_id: str
    plant_name: str
    species: str | None = None
    scientific_name: str | None = None
    description: str | None = None
    image_url: str | None = None
    group_id: str | None = None
    location_detail: str | None = None
    sunlight_requirement: str | None = None
    watering_frequency: str | None = None
    watering_interval_days: int = 7
    last_watered_at: datetime | None = None
    last_watered_by: str | None = None
    next_watering_at: datetime | None = None
    watering_status: WateringStatus = "healthy"
    qr_token: str | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class PaginatedPlantsResponse(BaseModel):
    items: list[PlantResponse]
    total: int
    limit: int
    offset: int

