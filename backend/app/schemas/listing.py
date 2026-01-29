from pydantic import BaseModel
from typing import Optional


class ListingCreate(BaseModel):
    title: str
    description: Optional[str]
    price: float


class ListingOut(BaseModel):
    id: int
    user_id: int
    title: str
    description: Optional[str]
    photo_path: Optional[str]
    price: float
    hidden: bool = False

    class Config:
        orm_mode = True
