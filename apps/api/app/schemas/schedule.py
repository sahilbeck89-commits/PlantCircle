from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ScheduleCareType = Literal["watering", "fertilizing", "pruning", "misting", "other"]


class ScheduleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plant_id: str
    care_type: ScheduleCareType
    frequency_days: int = Field(..., ge=1, le=365)
    next_due_at: datetime | None = None
    reminder_enabled: bool = True


class ScheduleUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    care_type: ScheduleCareType | None = None
    frequency_days: int | None = Field(default=None, ge=1, le=365)
    next_due_at: datetime | None = None
    reminder_enabled: bool | None = None


class ScheduleResponse(BaseModel):
    id: str
    plant_id: str
    user_id: str
    care_type: ScheduleCareType
    frequency_days: int
    next_due_at: datetime
    reminder_enabled: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None

