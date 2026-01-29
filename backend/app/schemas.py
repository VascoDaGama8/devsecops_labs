from pydantic import BaseModel
from typing import Optional


class UserCreate(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    id: int
    username: str
    is_admin: bool

    class Config:
        orm_mode = True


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

    class Config:
        orm_mode = True


class MessageCreate(BaseModel):
    to_user_id: int
    listing_id: int
    body_text: str


class MessageOut(BaseModel):
    id: int
    from_user_id: int
    to_user_id: int
    listing_id: int
    body_text: str
    attachment_path: Optional[str]

    class Config:
        orm_mode = True
