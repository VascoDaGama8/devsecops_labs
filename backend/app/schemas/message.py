from pydantic import BaseModel
from typing import Optional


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
