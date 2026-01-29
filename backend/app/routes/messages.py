from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
import os
from typing import Optional

from ..database import get_db
from ..models.user import User
from ..models.message import Messages
from ..models.listing import Listing
from ..schemas.message import MessageCreate, MessageOut
from . import auth

router = APIRouter(
    prefix="/messages",
    tags=["messages"]
)

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
ATTACHMENTS_DIR = os.path.join(UPLOAD_DIR, "attachments")
os.makedirs(ATTACHMENTS_DIR, exist_ok=True)

@router.post("/send", response_model=MessageOut)
async def send_message(
    to_user_id: int = Form(...),
    listing_id: int = Form(...),
    body_text: str = Form(...),
    attachment: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(auth.get_current_user)
):
    to_user = db.query(User).filter(User.id == to_user_id).first()
    if not to_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Получатель не найден"
        )
    
    attachment_path = None
    if attachment and attachment.filename:
        file_path = os.path.join(ATTACHMENTS_DIR, f"{current_user.id}_{attachment.filename}")
        with open(file_path, "wb") as f:
            content = await attachment.read()
            f.write(content)
        attachment_path = f"attachments/{current_user.id}_{attachment.filename}"
    
    message = Messages(
        from_user_id=current_user.id,
        to_user_id=to_user_id,
        listing_id=listing_id,
        body_text=body_text,
        attachment_path=attachment_path
    )
    
    db.add(message)
    db.commit()
    db.refresh(message)
    
    return message

@router.get("/download/{attachment_id}")
async def download_attachment(
    attachment_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(auth.get_current_user)
):
    message = db.query(Messages).filter(Messages.id == attachment_id).first()
    if not message or not message.attachment_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Вложение не найдено"
        )
    
    file_path = os.path.join(UPLOAD_DIR, message.attachment_path)
    if not os.path.exists(file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Файл не найден"
        )
    
    return FileResponse(file_path)

@router.get("/my", response_model=list[MessageOut])
async def get_my_messages(
    db: Session = Depends(get_db),
    current_user: User = Depends(auth.get_current_user)
):
    messages = db.query(Messages)\
        .filter(
            (Messages.from_user_id == current_user.id) | 
            (Messages.to_user_id == current_user.id)
        )\
        .order_by(Messages.created_at.desc())\
        .all()
    
    return messages


@router.get("/listing/{listing_id}")
async def get_listing_from_message(
    listing_id: int,
    db: Session = Depends(get_db)
):
    listing = db.query(Listing).filter(Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Объявление не найдено"
        )
    
    return {
        "id": listing.id,
        "user_id": listing.user_id,
        "title": listing.title,
        "description": listing.description,
        "price": listing.price,
        "photo_path": listing.photo_path,
        "hidden": listing.hidden,
        "created_at": listing.created_at
    }