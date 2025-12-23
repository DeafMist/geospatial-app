from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class PointOfInterestBase(BaseModel):
    name: str
    description: Optional[str] = None
    category: Optional[str] = None
    address: Optional[str] = None


class PointOfInterestCreate(PointOfInterestBase):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)


class PointOfInterest(PointOfInterestBase):
    id: int
    latitude: float
    longitude: float
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
        json_encoders = {
            datetime: lambda v: v.isoformat()
        }
