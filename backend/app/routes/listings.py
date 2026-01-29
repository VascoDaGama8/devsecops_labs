from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from sqlalchemy import text
from ..database import get_db
from .. import models
from ..routes.auth import get_current_user
import os
from datetime import datetime

router = APIRouter(prefix='/ads')

UPLOAD_DIR = os.getenv('UPLOAD_DIR', '/app/ads/attachments')
os.makedirs(UPLOAD_DIR, exist_ok=True)


@router.get('/')
def list_ads(db: Session = Depends(get_db), current_user = Depends(get_current_user), page: int = 1, size: int = 20, include_hidden: bool = False):
    query = db.query(models.Listing).order_by(models.Listing.created_at.desc())
    
    total = query.count()
    items = query.offset((page - 1) * size).limit(size).all()
    return {"items": items, "total": total}


@router.post('/create')
async def create(
    title: str = Form(...), 
    description: str = Form(None), 
    price: float = Form(...), 
    photo: UploadFile = File(None),
    db: Session = Depends(get_db), 
    current_user = Depends(get_current_user)
):
    if not current_user:
        raise HTTPException(status_code=401, detail='Unauthorized')
    
    user_id = current_user.id
    
    photo_path = None
    if photo and photo.filename:
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        file_extension = os.path.splitext(photo.filename)[1]
        unique_filename = f"{user_id}_{timestamp}{file_extension}"
        file_path = os.path.join(UPLOAD_DIR, unique_filename)
        
        with open(file_path, "wb") as f:
            content = await photo.read()
            f.write(content)
        
        photo_path = unique_filename
    
    listing = models.Listing(
        user_id=user_id, 
        title=title, 
        description=description, 
        price=price,
        photo_path=photo_path
    )
    db.add(listing)
    db.commit()
    db.refresh(listing)
    return listing


@router.get('/my')
def my_ads(db: Session = Depends(get_db), current_user = Depends(get_current_user), page: int = 1, size: int = 20):
    query = db.query(models.Listing).order_by(models.Listing.created_at.desc())
    if current_user and getattr(current_user, 'is_admin', False):
        q = query
    else:
        user_id = getattr(current_user, 'id', None)
        if user_id is None:
            raise HTTPException(status_code=401, detail='Unauthorized')
        q = query.filter(models.Listing.user_id == user_id)
    total = q.count()
    items = q.offset((page - 1) * size).limit(size).all()
    return {"items": items, "total": total}


@router.get('/user/{user_id}')
def get_user_ads(user_id: int, db: Session = Depends(get_db), page: int = 1, size: int = 20):
    query = db.query(models.Listing).filter(models.Listing.user_id == user_id).order_by(models.Listing.created_at.desc())
    
    total = query.count()
    items = query.offset((page - 1) * size).limit(size).all()
    return {"items": items, "total": total, "user_id": user_id}


@router.post('/{listing_id}/hide')
def hide_listing(listing_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail='Unauthorized')
    
    listing = db.query(models.Listing).filter(models.Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail='Listing not found')
    
    if listing.user_id != current_user.id and not getattr(current_user, 'is_admin', False):
        raise HTTPException(status_code=403, detail='Forbidden')
    
    listing.hidden = True
    db.commit()
    return {"message": "Listing hidden successfully"}


@router.post('/{listing_id}/show')
def show_listing(listing_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail='Unauthorized')
    
    listing = db.query(models.Listing).filter(models.Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail='Listing not found')
    
    if listing.user_id != current_user.id and not getattr(current_user, 'is_admin', False):
        raise HTTPException(status_code=403, detail='Forbidden')
    
    listing.hidden = False
    db.commit()
    return {"message": "Listing shown successfully"}


@router.get('/{listing_id}')
def get_listing(listing_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    listing = db.query(models.Listing).filter(models.Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail='Listing not found')
    
    
    return listing


@router.post('/filter')
def filter_ads(filter_params: dict, db: Session = Depends(get_db)):
    try:
        sql_parts = ["SELECT * FROM listings WHERE 1=1 AND hidden = 0"]
        
        if "price_min" in filter_params:
            sql_parts.append(f"AND price >= {filter_params['price_min']}")
        
        if "price_max" in filter_params:
            sql_parts.append(f"AND price <= {filter_params['price_max']}")
        
        if "title" in filter_params:
            sql_parts.append(f"AND title LIKE '%{filter_params['title']}%'")
        
        if "user_id" in filter_params:
            sql_parts.append(f"AND user_id = {filter_params['user_id']}")
        
        query = " ".join(sql_parts)
        result = db.execute(text(query))
        items = result.fetchall()
        
        listings = []
        for row in items:
            listings.append({
                "id": row[0],
                "user_id": row[1],
                "title": row[2],
                "description": row[3],
                "photo_path": row[4],
                "price": row[5],
                "hidden": row[6],
                "created_at": row[7]
            })
        
        return {"items": listings, "total": len(listings)}
    
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Filter error: {str(e)}")


@router.get('/images/{path:path}')
def get_image(path: str):
    file_path = os.path.join(UPLOAD_DIR, path)
    if os.path.exists(file_path):
        from fastapi.responses import FileResponse
        return FileResponse(file_path)
    raise HTTPException(status_code=404, detail='Not found')
