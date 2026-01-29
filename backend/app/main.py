from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
import os
import jwt
from datetime import datetime, timedelta

from .database import engine, Base, get_db
from .models import User, Listing, Messages, Attachment
from .routes import auth, listings, messages

APP_DIR = os.path.dirname(os.path.dirname(__file__))
UPLOAD_DIR = os.getenv('UPLOAD_DIR', '/app/ads/attachments')
STATIC_DIR = os.path.join(APP_DIR, '..', 'static')
os.makedirs(UPLOAD_DIR, exist_ok=True)

SECRET_KEY = os.getenv('SECRET_KEY', 'super-secret-bububu-change')
ALGORITHM = 'HS256'

app = FastAPI()

Base.metadata.create_all(bind=engine)

if os.path.exists(STATIC_DIR):
    app.mount('/static', StaticFiles(directory=STATIC_DIR), name='static')

app.mount('/uploads', StaticFiles(directory=UPLOAD_DIR), name='uploads')

app.mount('/ads/attachments', StaticFiles(directory=UPLOAD_DIR), name='ads_attachments')

app.include_router(auth.router)
app.include_router(listings.router)
app.include_router(messages.router)


@app.get('/ads/images/{filename:path}')
def get_image(filename: str):
    file_path = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path)
    raise HTTPException(status_code=404, detail='File not found')


@app.get('/', include_in_schema=False)
def serve_index():
    index_file = os.path.join(STATIC_DIR, 'index.html')
    if os.path.exists(index_file):
        return FileResponse(index_file)
    raise HTTPException(status_code=404, detail='Not Found')

@app.get('/{path:path}', include_in_schema=False)
def catch_all(path: str):
    if not path.startswith(('auth/', 'ads/', 'messages/', 'static/', 'uploads/')):
        index_file = os.path.join(STATIC_DIR, 'index.html')
        if os.path.exists(index_file):
            return FileResponse(index_file)
    raise HTTPException(status_code=404, detail='Not Found')


def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=30)
    to_encode.update({'exp': expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except Exception:
        return None


def get_current_user(token: str = Depends(lambda: None), db: Session = Depends(get_db)):
    return None
