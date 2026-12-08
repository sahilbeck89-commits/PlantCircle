from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

CareType = Literal["watering", "fertilizing", "pruning", "misting", "repotting", "other"]


class CareLogCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    care_type: CareType
    notes: str | None = Field(default=None, max_length=1000)
    completed_at: datetime | None = None


class CareLogUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    care_type: CareType | None = None
    notes: str | None = Field(default=None, max_length=1000)
    completed_at: datetime | None = None


class CareLogResponse(BaseModel):
    id: str
    plant_id: str
    user_id: str
    care_type: CareType
    notes: str | None = None
    completed_at: datetime
    created_at: datetime | None = None

