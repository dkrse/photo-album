from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File, Form, Query, Request
from fastapi.responses import HTMLResponse, FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import and_, or_, select, func, text
from datetime import datetime, timedelta
from typing import List, Optional
from contextlib import asynccontextmanager
import os
from pydantic import BaseModel
from io import BytesIO
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
import zipfile
import tempfile
import shutil
import gc

from database import get_db, create_tables, User, Photo, Category, Tag, PhotoExif, photo_tags, SystemSettings
from auth import authenticate_user, create_access_token, get_current_user, get_admin_user, get_password_hash, ACCESS_TOKEN_EXPIRE_MINUTES
from photo_utils import calculate_file_hash, get_exif_datetime, get_image_dimensions, save_photo, create_thumbnail, create_thumbnails, is_image_file, get_all_exif_data

@asynccontextmanager
async def lifespan(app: FastAPI):
    create_tables()
    yield

app = FastAPI(title="Photo Album Manager", lifespan=lifespan)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Direct photo download endpoint by photo ID
@app.get("/download/photo/{photo_id}")
async def download_single_photo(photo_id: str, db: Session = Depends(get_db)):
    """Download a single photo by ID with readable filename"""
    # Get photo from database
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()

    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    # Construct file path for original photo
    file_path = os.path.join("data/photos", f"{photo.file_hash}{photo.file_extension}")

    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Photo file not found")

    # Create readable filename from title
    safe_title = "".join(c for c in photo.title if c.isalnum() or c in (' ', '-', '_', 'áäčďéěíĺľňóôŕšťúůýžÁÄČĎÉĚÍĹĽŇÓÔŔŠŤÚŮÝŽ')).strip()
    if not safe_title:
        safe_title = photo.file_hash[:8]

    download_filename = f"{safe_title}{photo.file_extension}"

    # Return file for download with readable name
    return FileResponse(
        file_path,
        media_type='application/octet-stream',
        filename=download_filename
    )

# Custom photo serving with cache headers
@app.get("/photos/original/{filename}")
@app.head("/photos/original/{filename}")
async def serve_original_photo(filename: str):
    """Serve original full-size photo with cache headers"""
    file_path = os.path.join("data/photos", filename)

    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Photo not found")

    # Aggressive cache headers (1 year)
    headers = {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Expires": "Thu, 31 Dec 2037 23:55:55 GMT"
    }

    return FileResponse(file_path, headers=headers)

@app.get("/photos/{size}/{filename}")
@app.head("/photos/{size}/{filename}")
async def serve_photo(size: str, filename: str):
    """Serve photos with aggressive cache headers for performance"""
    # Validate size parameter
    if size not in ['thumb', 'small', 'medium']:
        raise HTTPException(status_code=404, detail="Invalid size")

    # Construct file path
    file_path = os.path.join("data/photos", size, filename)

    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Photo not found")

    # Aggressive cache headers (1 year)
    headers = {
        "Cache-Control": "public, max-age=31536000, immutable",
        "Expires": "Thu, 31 Dec 2037 23:55:55 GMT"
    }

    return FileResponse(file_path, headers=headers)

class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    is_admin: bool = False

class UserLogin(BaseModel):
    username: str
    password: str

class CategoryCreate(BaseModel):
    name: str
    description: str = ""

class TagCreate(BaseModel):
    name: str
    description: str = ""
    restricted: bool = False

class PhotoUpdate(BaseModel):
    title: str
    description: str = ""
    category_id: Optional[str] = None
    tag_ids: List[str] = []
    custom_datetime: Optional[datetime] = None
    rating: Optional[int] = None

class PasswordChange(BaseModel):
    current_password: str
    new_password: str

class UserUpdate(BaseModel):
    username: str
    email: str
    is_admin: bool

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.get("/favicon.ico")
async def favicon():
    return FileResponse("static/favicon.ico", media_type="image/x-icon")

@app.post("/register")
async def register(user: UserCreate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    db_user = db.query(User).filter(User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")

    hashed_password = get_password_hash(user.password)
    db_user = User(
        username=user.username,
        email=user.email,
        hashed_password=hashed_password,
        is_admin=user.is_admin
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return {"message": "User created successfully"}

@app.post("/login")
async def login(user: UserLogin, db: Session = Depends(get_db)):
    authenticated_user = authenticate_user(db, user.username, user.password)
    if not authenticated_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": authenticated_user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/me")
async def get_current_user_info(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return current_user

@app.get("/users")
async def get_users(current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    users = db.query(User).all()
    return users

@app.put("/users/{user_id}")
async def update_user(user_id: str, user_update: UserUpdate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Check if username already exists (except for current user)
    existing_user = db.query(User).filter(User.username == user_update.username, User.id != user_id).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already exists")

    # Check if email already exists (except for current user)
    existing_email = db.query(User).filter(User.email == user_update.email, User.id != user_id).first()
    if existing_email:
        raise HTTPException(status_code=400, detail="Email already exists")

    # Update user
    user.username = user_update.username
    user.email = user_update.email
    user.is_admin = user_update.is_admin

    db.commit()
    db.refresh(user)
    return user

@app.delete("/users/{user_id}")
async def delete_user(user_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Don't allow deleting yourself
    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")

    db.delete(user)
    db.commit()
    return {"message": "User deleted successfully"}

@app.post("/categories")
async def create_category(category: CategoryCreate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    db_category = Category(name=category.name, description=category.description)
    db.add(db_category)
    db.commit()
    db.refresh(db_category)
    return db_category

@app.get("/categories")
async def get_categories(db: Session = Depends(get_db)):
    return db.query(Category).all()

@app.put("/categories/{category_id}")
async def update_category(category_id: str, category: CategoryCreate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    db_category = db.query(Category).filter(Category.id == category_id).first()
    if not db_category:
        raise HTTPException(status_code=404, detail="Category not found")

    # Check if name already exists (except for current category)
    existing_category = db.query(Category).filter(Category.name == category.name, Category.id != category_id).first()
    if existing_category:
        raise HTTPException(status_code=400, detail="Category name already exists")

    db_category.name = category.name
    db_category.description = category.description

    db.commit()
    db.refresh(db_category)
    return db_category

@app.delete("/categories/{category_id}")
async def delete_category(category_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    category = db.query(Category).filter(Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    db.delete(category)
    db.commit()
    return {"message": "Category deleted successfully"}

@app.post("/tags")
async def create_tag(tag: TagCreate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    db_tag = Tag(name=tag.name, description=tag.description, restricted=tag.restricted)
    db.add(db_tag)
    db.commit()
    db.refresh(db_tag)
    return db_tag

@app.get("/tags")
async def get_tags(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if current_user.is_admin:
        return db.query(Tag).all()
    else:
        unrestricted_tags = db.query(Tag).filter(Tag.restricted == False).all()
        allowed_tags = current_user.allowed_tags
        return unrestricted_tags + allowed_tags

@app.put("/tags/{tag_id}")
async def update_tag(tag_id: str, tag: TagCreate, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    db_tag = db.query(Tag).filter(Tag.id == tag_id).first()
    if not db_tag:
        raise HTTPException(status_code=404, detail="Tag not found")

    # Check if name already exists (except for current tag)
    existing_tag = db.query(Tag).filter(Tag.name == tag.name, Tag.id != tag_id).first()
    if existing_tag:
        raise HTTPException(status_code=400, detail="Tag name already exists")

    db_tag.name = tag.name
    db_tag.description = tag.description
    db_tag.restricted = tag.restricted

    db.commit()
    db.refresh(db_tag)
    return db_tag

@app.delete("/tags/{tag_id}")
async def delete_tag(tag_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    tag = db.query(Tag).filter(Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag not found")
    db.delete(tag)
    db.commit()
    return {"message": "Tag deleted successfully"}

@app.get("/users/{user_id}/tags")
async def get_user_tags(user_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return {
        "user_tags": user.allowed_tags,
        "all_tags": db.query(Tag).filter(Tag.restricted == True).all()
    }

@app.post("/users/{user_id}/tags")
async def update_user_tags(user_id: str, tag_ids: List[str], current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Clear current tags
    user.allowed_tags.clear()

    # Add new tags
    if tag_ids:
        tags = db.query(Tag).filter(Tag.id.in_(tag_ids), Tag.restricted == True).all()
        user.allowed_tags.extend(tags)

    db.commit()
    return {"message": "User tags updated successfully"}

@app.post("/users/{user_id}/tags/{tag_id}")
async def assign_tag_to_user(user_id: str, tag_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    tag = db.query(Tag).filter(Tag.id == tag_id).first()

    if not user or not tag:
        raise HTTPException(status_code=404, detail="User or tag not found")

    if tag not in user.allowed_tags:
        user.allowed_tags.append(tag)
        db.commit()

    return {"message": "Tag assigned to user successfully"}

@app.delete("/users/{user_id}/tags/{tag_id}")
async def remove_tag_from_user(user_id: str, tag_id: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    tag = db.query(Tag).filter(Tag.id == tag_id).first()

    if not user or not tag:
        raise HTTPException(status_code=404, detail="User or tag not found")

    if tag in user.allowed_tags:
        user.allowed_tags.remove(tag)
        db.commit()

    return {"message": "Tag removed from user successfully"}

# User excluded tags endpoints (user can manage their own excluded tags)
@app.get("/user/excluded-tags")
async def get_user_excluded_tags(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get current user's excluded tags"""
    # Get all tags the user can see (same logic as /tags endpoint)
    if current_user.is_admin:
        available_tags = db.query(Tag).all()
    else:
        unrestricted_tags = db.query(Tag).filter(Tag.restricted == False).all()
        allowed_tags = current_user.allowed_tags
        available_tags = unrestricted_tags + allowed_tags

    return {
        "excluded_tags": current_user.excluded_tags,
        "all_tags": available_tags
    }

@app.post("/user/excluded-tags")
async def update_user_excluded_tags(tag_ids: List[str], current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Update current user's excluded tags"""
    # Clear current excluded tags
    current_user.excluded_tags.clear()

    # Add new excluded tags
    if tag_ids:
        tags = db.query(Tag).filter(Tag.id.in_(tag_ids)).all()
        current_user.excluded_tags.extend(tags)

    db.commit()
    return {"message": "Excluded tags updated successfully"}

# System Settings endpoints
@app.get("/settings/{key}")
async def get_setting(key: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get system setting by key (accessible to all authenticated users)"""
    setting = db.query(SystemSettings).filter(SystemSettings.key == key).first()
    if not setting:
        # Return default values for known settings
        if key == "map_tile_server":
            return {"key": key, "value": "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"}
        raise HTTPException(status_code=404, detail="Setting not found")
    return setting

@app.put("/settings/{key}")
async def update_setting(key: str, value: str, current_admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    """Update system setting (admin only)"""
    setting = db.query(SystemSettings).filter(SystemSettings.key == key).first()
    if setting:
        setting.value = value
        setting.updated_at = datetime.utcnow()
    else:
        setting = SystemSettings(key=key, value=value)
        db.add(setting)
    db.commit()
    db.refresh(setting)
    return setting

@app.post("/upload")
async def upload_photo(
    file: UploadFile = File(...),
    title: str = Form(...),
    description: str = Form(""),
    category_id: Optional[str] = Form(None),
    tag_ids: str = Form(""),
    custom_datetime: Optional[str] = Form(None),
    rating: Optional[int] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not is_image_file(file.filename):
        raise HTTPException(status_code=400, detail="File must be an image")

    # Read and calculate hash
    file_content = await file.read()
    file_hash = calculate_file_hash(file_content)
    file_extension = os.path.splitext(file.filename)[1].lower()
    file_size = len(file_content)

    existing_photo = db.query(Photo).filter(Photo.file_hash == file_hash).first()
    if existing_photo and not existing_photo.is_deleted:
        raise HTTPException(status_code=400, detail="Photo already exists")

    # Save file immediately and clear from memory
    file_path = save_photo(file_content, file_hash, file_extension)
    del file_content
    gc.collect()

    # Now process saved file (not from memory)
    # Create multi-size thumbnails in WebP format
    create_thumbnails(file_path, file_hash, file_extension)

    width, height = get_image_dimensions(file_path)
    exif_datetime = get_exif_datetime(file_path)
    exif_data = get_all_exif_data(file_path)

    # Use EXIF datetime as custom datetime if not provided
    parsed_custom_datetime = None
    if custom_datetime:
        try:
            parsed_custom_datetime = datetime.fromisoformat(custom_datetime)
        except ValueError:
            pass
    elif exif_datetime:
        # If no custom datetime provided but EXIF exists, use it
        parsed_custom_datetime = exif_datetime

    # Use original filename (without extension) as title if not provided
    final_title = title if title and title.strip() else os.path.splitext(file.filename)[0]

    db_photo = Photo(
        title=final_title,
        description=description,
        file_hash=file_hash,
        original_filename=file.filename,
        file_extension=file_extension,
        file_size=file_size,
        width=width,
        height=height,
        exif_datetime=exif_datetime,
        custom_datetime=parsed_custom_datetime,
        uploaded_by=current_user.id,
        category_id=category_id if category_id and category_id.strip() else None,
        rating=rating if rating and 1 <= rating <= 5 else None
    )

    db.add(db_photo)
    db.commit()
    db.refresh(db_photo)

    # Save EXIF to separate table
    if exif_data:
        photo_exif = PhotoExif(
            photo_id=db_photo.id,
            exif_data=exif_data
        )
        db.add(photo_exif)

    if tag_ids and tag_ids.strip():
        tag_id_list = [t.strip() for t in tag_ids.split(",") if t.strip()]
        for tag_id in tag_id_list:
            tag = db.query(Tag).filter(Tag.id == tag_id).first()
            if tag and (not tag.restricted or current_user.is_admin or tag in current_user.allowed_tags):
                db_photo.tags.append(tag)

    db.commit()

    # Reload with relationships
    db.refresh(db_photo)
    db_photo = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags)
    ).filter(Photo.id == db_photo.id).first()

    return db_photo

@app.get("/photos")
async def get_photos(
    search: Optional[str] = Query(None),
    category_id: Optional[str] = Query(None),
    tag_ids: Optional[str] = Query(None),
    exclude_tag_ids: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    exclude_date_from: Optional[str] = Query(None),
    exclude_date_to: Optional[str] = Query(None),
    rating_from: Optional[int] = Query(None),
    rating_to: Optional[int] = Query(None),
    uploaded_after: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("random"),
    random_seed: Optional[str] = Query(None),
    page: int = Query(1),
    per_page: int = Query(24),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Use selectinload instead of joinedload to avoid N+1 queries
    # selectinload issues separate queries but is more efficient for collections
    query = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags)
    ).filter(Photo.is_deleted == False)

    if search:
        query = query.filter(
            or_(
                Photo.title.ilike(f"%{search}%"),
                Photo.description.ilike(f"%{search}%"),
                Photo.original_filename.ilike(f"%{search}%")
            )
        )

    if category_id:
        query = query.filter(Photo.category_id == category_id)

    if tag_ids:
        tag_id_list = [t.strip() for t in tag_ids.split(",") if t.strip()]
        # Use subquery to avoid JOIN conflicts with exclude_tag_ids
        # OR logic: photo has at least one of the selected tags
        photos_with_tags = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.in_(photos_with_tags))

    # Merge user's excluded tags from settings with query parameter excluded tags
    exclude_tag_id_list = []

    # Add user's excluded tags from settings (always apply these)
    user_excluded_tag_ids = [str(tag.id) for tag in current_user.excluded_tags]
    exclude_tag_id_list.extend(user_excluded_tag_ids)

    # Add excluded tags from query parameter
    if exclude_tag_ids:
        exclude_tag_id_list.extend([t.strip() for t in exclude_tag_ids.split(",") if t.strip()])

    # Remove duplicates
    exclude_tag_id_list = list(set(exclude_tag_id_list))

    # Apply exclusion filter if there are any excluded tags
    if exclude_tag_id_list:
        # Exclude photos that have any of the excluded tags
        excluded_photos = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(exclude_tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.not_in(excluded_photos))

    if date_from:
        try:
            date_from_parsed = datetime.fromisoformat(date_from)
            query = query.filter(
                or_(
                    Photo.exif_datetime >= date_from_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime >= date_from_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at >= date_from_parsed)
                )
            )
        except ValueError:
            pass

    if date_to:
        try:
            date_to_parsed = datetime.fromisoformat(date_to)
            query = query.filter(
                or_(
                    Photo.exif_datetime <= date_to_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime <= date_to_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at <= date_to_parsed)
                )
            )
        except ValueError:
            pass

    if exclude_date_from and exclude_date_to:
        try:
            exclude_date_from_parsed = datetime.fromisoformat(exclude_date_from)
            exclude_date_to_parsed = datetime.fromisoformat(exclude_date_to)
            # Exclude photos whose date falls within the excluded range
            query = query.filter(
                ~or_(
                    and_(
                        Photo.exif_datetime >= exclude_date_from_parsed,
                        Photo.exif_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime >= exclude_date_from_parsed,
                        Photo.custom_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime.is_(None),
                        Photo.uploaded_at >= exclude_date_from_parsed,
                        Photo.uploaded_at <= exclude_date_to_parsed
                    )
                )
            )
        except ValueError:
            pass

    # Rating range filter
    if rating_from is not None and 1 <= rating_from <= 5:
        query = query.filter(Photo.rating >= rating_from)
    if rating_to is not None and 1 <= rating_to <= 5:
        query = query.filter(Photo.rating <= rating_to)

    if uploaded_after:
        try:
            uploaded_after_parsed = datetime.fromisoformat(uploaded_after)
            query = query.filter(Photo.uploaded_at >= uploaded_after_parsed)
        except ValueError:
            pass

    # Apply visibility filtering based on user permissions
    if not current_user.is_admin:
        # Get user's allowed tag IDs
        user_allowed_tag_ids = [tag.id for tag in current_user.allowed_tags]

        # Photo is visible if:
        # 1. It has no tags (available to everyone)
        # 2. It has only unrestricted tags (available to everyone)
        # 3. It has restricted tags that the user is allowed to see

        # Subquery to get photos with restricted tags that user is NOT allowed to see
        if user_allowed_tag_ids:
            # User cannot see photos with restricted tags they're not allowed to see
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(~Tag.id.in_(user_allowed_tag_ids))
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()
        else:
            # User has no allowed tags, so can't see any photos with restricted tags
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()

        # Filter out forbidden photos
        query = query.filter(Photo.id.not_in(forbidden_restricted_photos))

    # Apply sorting
    if sort_by == "title_asc":
        query = query.order_by(Photo.title.asc())
    elif sort_by == "title_desc":
        query = query.order_by(Photo.title.desc())
    elif sort_by == "size_desc":
        query = query.order_by(Photo.file_size.desc())
    elif sort_by == "size_asc":
        query = query.order_by(Photo.file_size.asc())
    elif sort_by == "date_desc":
        # Sort by EXIF date first, then custom date, then upload date (newest first)
        query = query.order_by(
            Photo.exif_datetime.desc().nullslast(),
            Photo.custom_datetime.desc().nullslast(),
            Photo.uploaded_at.desc()
        )
    elif sort_by == "date_asc":
        # Sort by EXIF date first, then custom date, then upload date (oldest first)
        query = query.order_by(
            Photo.exif_datetime.asc().nullsfirst(),
            Photo.custom_datetime.asc().nullsfirst(),
            Photo.uploaded_at.asc()
        )
    elif sort_by == "random":
        # Use stable random ordering based on ID hash + seed for consistent pagination
        if random_seed:
            query = query.order_by(text(f"md5(id::text || '{random_seed}')"))
        else:
            query = query.order_by(text('md5(id::text)'))
    else:
        # Default to random if invalid sort_by value
        if random_seed:
            query = query.order_by(text(f"md5(id::text || '{random_seed}')"))
        else:
            query = query.order_by(text('md5(id::text)'))

    # Get total count for pagination
    total_count = query.count()

    # Get total size of all photos in the filtered query
    total_size = db.query(func.sum(Photo.file_size)).filter(
        Photo.id.in_(query.with_entities(Photo.id).subquery())
    ).scalar() or 0

    # Apply pagination if per_page is not "all"
    if per_page > 0:
        skip = (page - 1) * per_page
        photos = query.offset(skip).limit(per_page).all()
    else:
        photos = query.all()

    return {
        "photos": photos,
        "total": total_count,
        "total_size": int(total_size),
        "page": page,
        "per_page": per_page,
        "total_pages": (total_count + per_page - 1) // per_page if per_page > 0 else 1
    }

@app.get("/photos/{photo_id}/exif")
@app.get("/{photo_id}/exif")
async def get_photo_exif(photo_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    # Try to get EXIF from separate table first
    photo_exif = db.query(PhotoExif).filter(PhotoExif.photo_id == photo_id).first()
    if photo_exif and photo_exif.exif_data:
        return {"exif_data": photo_exif.exif_data}

    # Fallback: check old exif_data column (backward compatibility)
    if photo.exif_data:
        exif_dict = photo.exif_data if isinstance(photo.exif_data, dict) else {}
        # Migrate to new table
        if exif_dict:
            new_exif = PhotoExif(photo_id=photo.id, exif_data=exif_dict)
            db.add(new_exif)
            db.commit()
        return {"exif_data": exif_dict}

    # Last resort: read from file
    file_path = os.path.join("data/photos", f"{photo.file_hash}{photo.file_extension}")
    if os.path.exists(file_path):
        exif_data = get_all_exif_data(file_path)
        if exif_data:
            # Save to new table
            new_exif = PhotoExif(photo_id=photo.id, exif_data=exif_data)
            db.add(new_exif)
            db.commit()
        return {"exif_data": exif_data if exif_data else {}}

    return {"exif_data": {}}

@app.put("/photos/{photo_id}")
@app.post("/photos/{photo_id}/update")
async def update_photo_post(
    photo_id: str,
    photo_update: PhotoUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    photo.title = photo_update.title
    photo.description = photo_update.description
    photo.category_id = photo_update.category_id if (photo_update.category_id and photo_update.category_id.strip()) else None
    photo.custom_datetime = photo_update.custom_datetime
    photo.rating = photo_update.rating if photo_update.rating and 1 <= photo_update.rating <= 5 else None

    photo.tags.clear()
    for tag_id in photo_update.tag_ids:
        tag = db.query(Tag).filter(Tag.id == tag_id).first()
        if tag and (not tag.restricted or current_user.is_admin or tag in current_user.allowed_tags):
            photo.tags.append(tag)

    db.commit()

    # Reload with relationships
    photo = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags)
    ).filter(Photo.id == photo_id).first()

    return photo

@app.post("/{photo_id}/update")
async def update_photo_nginx(
    photo_id: str,
    photo_update: PhotoUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    photo.title = photo_update.title
    photo.description = photo_update.description
    photo.category_id = photo_update.category_id if (photo_update.category_id and photo_update.category_id.strip()) else None
    photo.custom_datetime = photo_update.custom_datetime
    photo.rating = photo_update.rating if photo_update.rating and 1 <= photo_update.rating <= 5 else None

    photo.tags.clear()
    for tag_id in photo_update.tag_ids:
        tag = db.query(Tag).filter(Tag.id == tag_id).first()
        if tag and (not tag.restricted or current_user.is_admin or tag in current_user.allowed_tags):
            photo.tags.append(tag)

    db.commit()

    # Reload with relationships
    photo = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags)
    ).filter(Photo.id == photo_id).first()

    return photo

@app.delete("/photos/{photo_id}")
@app.post("/photos/{photo_id}/delete")
async def delete_photo_post(photo_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    photo.is_deleted = True
    db.commit()
    return {"message": "Photo deleted successfully"}

@app.post("/{photo_id}/delete")
async def delete_photo_nginx(photo_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    photo = db.query(Photo).filter(Photo.id == photo_id, Photo.is_deleted == False).first()
    if not photo:
        raise HTTPException(status_code=404, detail="Photo not found")

    photo.is_deleted = True
    db.commit()
    return {"message": "Photo deleted successfully"}

@app.post("/change-password")
async def change_password(password_data: PasswordChange, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from auth import verify_password, get_password_hash

    # Verify current password
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    # Update password
    current_user.hashed_password = get_password_hash(password_data.new_password)
    db.commit()

    return {"message": "Password changed successfully"}

@app.get("/download/photos")
async def download_photos_bulk(
    search: Optional[str] = Query(None),
    category_id: Optional[str] = Query(None),
    tag_ids: Optional[str] = Query(None),
    exclude_tag_ids: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    exclude_date_from: Optional[str] = Query(None),
    exclude_date_to: Optional[str] = Query(None),
    rating_from: Optional[int] = Query(None),
    rating_to: Optional[int] = Query(None),
    uploaded_after: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("random"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download all filtered photos as a ZIP archive"""

    # Use the same query logic as /photos endpoint to respect filters
    query = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags)
    ).filter(Photo.is_deleted == False)

    # Apply filters (same as /photos endpoint)
    if search:
        query = query.filter(
            or_(
                Photo.title.ilike(f"%{search}%"),
                Photo.description.ilike(f"%{search}%"),
                Photo.original_filename.ilike(f"%{search}%")
            )
        )

    if category_id:
        query = query.filter(Photo.category_id == category_id)

    if tag_ids:
        tag_id_list = [t.strip() for t in tag_ids.split(",") if t.strip()]
        # Use subquery to avoid JOIN conflicts with exclude_tag_ids
        # OR logic: photo has at least one of the selected tags
        photos_with_tags = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.in_(photos_with_tags))

    # Merge user's excluded tags from settings with query parameter excluded tags
    exclude_tag_id_list = []

    # Add user's excluded tags from settings (always apply these)
    user_excluded_tag_ids = [str(tag.id) for tag in current_user.excluded_tags]
    exclude_tag_id_list.extend(user_excluded_tag_ids)

    # Add excluded tags from query parameter
    if exclude_tag_ids:
        exclude_tag_id_list.extend([t.strip() for t in exclude_tag_ids.split(",") if t.strip()])

    # Remove duplicates
    exclude_tag_id_list = list(set(exclude_tag_id_list))

    # Apply exclusion filter if there are any excluded tags
    if exclude_tag_id_list:
        # Exclude photos that have any of the excluded tags
        excluded_photos = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(exclude_tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.not_in(excluded_photos))

    if date_from:
        try:
            date_from_parsed = datetime.fromisoformat(date_from)
            query = query.filter(
                or_(
                    Photo.exif_datetime >= date_from_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime >= date_from_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at >= date_from_parsed)
                )
            )
        except ValueError:
            pass

    if date_to:
        try:
            date_to_parsed = datetime.fromisoformat(date_to)
            query = query.filter(
                or_(
                    Photo.exif_datetime <= date_to_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime <= date_to_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at <= date_to_parsed)
                )
            )
        except ValueError:
            pass

    if exclude_date_from and exclude_date_to:
        try:
            exclude_date_from_parsed = datetime.fromisoformat(exclude_date_from)
            exclude_date_to_parsed = datetime.fromisoformat(exclude_date_to)
            # Exclude photos whose date falls within the excluded range
            query = query.filter(
                ~or_(
                    and_(
                        Photo.exif_datetime >= exclude_date_from_parsed,
                        Photo.exif_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime >= exclude_date_from_parsed,
                        Photo.custom_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime.is_(None),
                        Photo.uploaded_at >= exclude_date_from_parsed,
                        Photo.uploaded_at <= exclude_date_to_parsed
                    )
                )
            )
        except ValueError:
            pass

    # Rating range filter
    if rating_from is not None and 1 <= rating_from <= 5:
        query = query.filter(Photo.rating >= rating_from)
    if rating_to is not None and 1 <= rating_to <= 5:
        query = query.filter(Photo.rating <= rating_to)

    if uploaded_after:
        try:
            uploaded_after_parsed = datetime.fromisoformat(uploaded_after)
            query = query.filter(Photo.uploaded_at >= uploaded_after_parsed)
        except ValueError:
            pass

    # Apply visibility filtering (same as /photos endpoint)
    if not current_user.is_admin:
        user_allowed_tag_ids = [tag.id for tag in current_user.allowed_tags]

        if user_allowed_tag_ids:
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(~Tag.id.in_(user_allowed_tag_ids))
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()
        else:
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()

        query = query.filter(Photo.id.not_in(forbidden_restricted_photos))

    # Apply sorting (same logic as /photos endpoint)
    if sort_by == "title_asc":
        query = query.order_by(Photo.title.asc())
    elif sort_by == "title_desc":
        query = query.order_by(Photo.title.desc())
    elif sort_by == "size_desc":
        query = query.order_by(Photo.file_size.desc())
    elif sort_by == "size_asc":
        query = query.order_by(Photo.file_size.asc())
    elif sort_by == "date_desc":
        query = query.order_by(
            Photo.exif_datetime.desc().nullslast(),
            Photo.custom_datetime.desc().nullslast(),
            Photo.uploaded_at.desc()
        )
    elif sort_by == "date_asc":
        query = query.order_by(
            Photo.exif_datetime.asc().nullsfirst(),
            Photo.custom_datetime.asc().nullsfirst(),
            Photo.uploaded_at.asc()
        )
    elif sort_by == "random":
        # Use stable random ordering based on ID hash
        query = query.order_by(text('md5(id::text)'))
    else:
        query = query.order_by(text('md5(id::text)'))

    # Count photos first to avoid loading all into memory
    photo_count = query.count()

    if photo_count == 0:
        raise HTTPException(status_code=404, detail="No photos found")

    # Create temporary file for ZIP (avoids holding entire ZIP in RAM)
    temp_zip = tempfile.NamedTemporaryFile(mode='w+b', delete=False, suffix='.zip')
    temp_zip_path = temp_zip.name
    temp_zip.close()

    try:
        # Create ZIP archive directly to temp file
        with zipfile.ZipFile(temp_zip_path, 'w', zipfile.ZIP_DEFLATED) as zip_file:
            used_filenames = set()

            # Stream photos in batches of 50 to reduce memory
            batch_size = 50
            for offset in range(0, photo_count, batch_size):
                batch_photos = query.limit(batch_size).offset(offset).all()

                for photo in batch_photos:
                    # Path to original photo file
                    file_path = os.path.join("data/photos", f"{photo.file_hash}{photo.file_extension}")

                    if os.path.exists(file_path):
                        # Create safe filename
                        safe_title = "".join(c for c in photo.title if c.isalnum() or c in (' ', '-', '_')).strip()
                        if not safe_title:
                            safe_title = photo.file_hash[:8]

                        # Add to ZIP with readable name
                        zip_filename = f"{safe_title}{photo.file_extension}"

                        # Handle duplicate filenames
                        counter = 1
                        original_zip_filename = zip_filename
                        while zip_filename in used_filenames:
                            name_without_ext = original_zip_filename.rsplit('.', 1)[0]
                            ext = original_zip_filename.rsplit('.', 1)[1] if '.' in original_zip_filename else ''
                            zip_filename = f"{name_without_ext}_{counter}.{ext}" if ext else f"{name_without_ext}_{counter}"
                            counter += 1

                        used_filenames.add(zip_filename)
                        # Add file to ZIP
                        zip_file.write(file_path, zip_filename)

                # Clear batch from memory
                del batch_photos
                gc.collect()

        # Generate filename with timestamp
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"fotografie_{timestamp}.zip"

        # Stream file with iterator and auto-cleanup
        def iterfile():
            try:
                with open(temp_zip_path, 'rb') as f:
                    while chunk := f.read(65536):  # 64KB chunks
                        yield chunk
            finally:
                # Clean up temp file after streaming
                try:
                    os.unlink(temp_zip_path)
                except:
                    pass

        # Return as streaming response
        return StreamingResponse(
            iterfile(),
            media_type='application/zip',
            headers={
                'Content-Disposition': f'attachment; filename="{filename}"'
            }
        )
    except Exception as e:
        # Clean up temp file on error
        try:
            os.unlink(temp_zip_path)
        except:
            pass
        raise e

@app.get("/export/excel")
async def export_to_excel(
    search: Optional[str] = Query(None),
    category_id: Optional[str] = Query(None),
    tag_ids: Optional[str] = Query(None),
    exclude_tag_ids: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    exclude_date_from: Optional[str] = Query(None),
    exclude_date_to: Optional[str] = Query(None),
    rating_from: Optional[int] = Query(None),
    rating_to: Optional[int] = Query(None),
    uploaded_after: Optional[str] = Query(None),
    sort_by: Optional[str] = Query("random"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Export photos data to Excel file with all metadata"""

    # Use the same query logic as /photos endpoint to respect filters
    query = db.query(Photo).options(
        selectinload(Photo.category),
        selectinload(Photo.tags),
        selectinload(Photo.uploader)
    ).filter(Photo.is_deleted == False)

    # Apply filters (same as /photos endpoint)
    if search:
        query = query.filter(
            or_(
                Photo.title.ilike(f"%{search}%"),
                Photo.description.ilike(f"%{search}%"),
                Photo.original_filename.ilike(f"%{search}%")
            )
        )

    if category_id:
        query = query.filter(Photo.category_id == category_id)

    if tag_ids:
        tag_id_list = [t.strip() for t in tag_ids.split(",") if t.strip()]
        # Use subquery to avoid JOIN conflicts with exclude_tag_ids
        # OR logic: photo has at least one of the selected tags
        photos_with_tags = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.in_(photos_with_tags))

    # Merge user's excluded tags from settings with query parameter excluded tags
    exclude_tag_id_list = []

    # Add user's excluded tags from settings (always apply these)
    user_excluded_tag_ids = [str(tag.id) for tag in current_user.excluded_tags]
    exclude_tag_id_list.extend(user_excluded_tag_ids)

    # Add excluded tags from query parameter
    if exclude_tag_ids:
        exclude_tag_id_list.extend([t.strip() for t in exclude_tag_ids.split(",") if t.strip()])

    # Remove duplicates
    exclude_tag_id_list = list(set(exclude_tag_id_list))

    # Apply exclusion filter if there are any excluded tags
    if exclude_tag_id_list:
        # Exclude photos that have any of the excluded tags
        excluded_photos = (
            select(photo_tags.c.photo_id)
            .where(photo_tags.c.tag_id.in_(exclude_tag_id_list))
            .distinct()
        ).scalar_subquery()
        query = query.filter(Photo.id.not_in(excluded_photos))

    if date_from:
        try:
            date_from_parsed = datetime.fromisoformat(date_from)
            query = query.filter(
                or_(
                    Photo.exif_datetime >= date_from_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime >= date_from_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at >= date_from_parsed)
                )
            )
        except ValueError:
            pass

    if date_to:
        try:
            date_to_parsed = datetime.fromisoformat(date_to)
            query = query.filter(
                or_(
                    Photo.exif_datetime <= date_to_parsed,
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime <= date_to_parsed),
                    and_(Photo.exif_datetime.is_(None), Photo.custom_datetime.is_(None), Photo.uploaded_at <= date_to_parsed)
                )
            )
        except ValueError:
            pass

    if exclude_date_from and exclude_date_to:
        try:
            exclude_date_from_parsed = datetime.fromisoformat(exclude_date_from)
            exclude_date_to_parsed = datetime.fromisoformat(exclude_date_to)
            # Exclude photos whose date falls within the excluded range
            query = query.filter(
                ~or_(
                    and_(
                        Photo.exif_datetime >= exclude_date_from_parsed,
                        Photo.exif_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime >= exclude_date_from_parsed,
                        Photo.custom_datetime <= exclude_date_to_parsed
                    ),
                    and_(
                        Photo.exif_datetime.is_(None),
                        Photo.custom_datetime.is_(None),
                        Photo.uploaded_at >= exclude_date_from_parsed,
                        Photo.uploaded_at <= exclude_date_to_parsed
                    )
                )
            )
        except ValueError:
            pass

    # Rating range filter
    if rating_from is not None and 1 <= rating_from <= 5:
        query = query.filter(Photo.rating >= rating_from)
    if rating_to is not None and 1 <= rating_to <= 5:
        query = query.filter(Photo.rating <= rating_to)

    if uploaded_after:
        try:
            uploaded_after_parsed = datetime.fromisoformat(uploaded_after)
            query = query.filter(Photo.uploaded_at >= uploaded_after_parsed)
        except ValueError:
            pass

    # Apply visibility filtering (same as /photos endpoint)
    if not current_user.is_admin:
        user_allowed_tag_ids = [tag.id for tag in current_user.allowed_tags]

        if user_allowed_tag_ids:
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(~Tag.id.in_(user_allowed_tag_ids))
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()
        else:
            forbidden_restricted_photos = (
                select(Photo.id)
                .join(photo_tags, Photo.id == photo_tags.c.photo_id)
                .join(Tag, Tag.id == photo_tags.c.tag_id)
                .where(Tag.restricted == True)
                .where(Photo.is_deleted == False)
                .distinct()
            ).scalar_subquery()

        query = query.filter(Photo.id.not_in(forbidden_restricted_photos))

    # Apply sorting (same logic as /photos endpoint)
    if sort_by == "title_asc":
        query = query.order_by(Photo.title.asc())
    elif sort_by == "title_desc":
        query = query.order_by(Photo.title.desc())
    elif sort_by == "size_desc":
        query = query.order_by(Photo.file_size.desc())
    elif sort_by == "size_asc":
        query = query.order_by(Photo.file_size.asc())
    elif sort_by == "date_desc":
        query = query.order_by(
            Photo.exif_datetime.desc().nullslast(),
            Photo.custom_datetime.desc().nullslast(),
            Photo.uploaded_at.desc()
        )
    elif sort_by == "date_asc":
        query = query.order_by(
            Photo.exif_datetime.asc().nullsfirst(),
            Photo.custom_datetime.asc().nullsfirst(),
            Photo.uploaded_at.asc()
        )
    elif sort_by == "random":
        # Use stable random ordering based on ID hash
        query = query.order_by(text('md5(id::text)'))
    else:
        query = query.order_by(text('md5(id::text)'))

    # Count photos first
    photo_count = query.count()

    if photo_count == 0:
        raise HTTPException(status_code=404, detail="No photos found")

    # Create temporary file for Excel (avoids holding entire workbook in RAM)
    temp_excel = tempfile.NamedTemporaryFile(mode='w+b', delete=False, suffix='.xlsx')
    temp_excel_path = temp_excel.name
    temp_excel.close()

    try:
        # Create Excel workbook with write_only mode for memory efficiency
        wb = Workbook(write_only=True)
        ws = wb.create_sheet(title="Fotografie")

        # Define headers
        headers = [
            'ID',
            'Názov',
            'Popis',
            'Kategória',
            'Tagy',
            'Pôvodný názov súboru',
            'Hash súboru',
            'Prípona',
            'Veľkosť (B)',
            'Šírka (px)',
            'Výška (px)',
            'EXIF dátum',
            'Vlastný dátum',
            'Dátum nahrania',
            'Nahral používateľ',
            'URL náhľadu',
            'URL strednej veľkosti',
            'URL originálu'
        ]

        # Write headers (in write_only mode, use append)
        ws.append(headers)

        # Process photos in batches to reduce memory usage
        batch_size = 100
        for offset in range(0, photo_count, batch_size):
            batch_photos = query.limit(batch_size).offset(offset).all()

            for photo in batch_photos:
                # Category name
                category_name = photo.category.name if photo.category else ""

                # Tags (comma separated)
                tags_str = ", ".join([tag.name for tag in photo.tags]) if photo.tags else ""

                # Uploader username
                uploader_name = photo.uploader.username if photo.uploader else ""

                # Format dates
                exif_date_str = photo.exif_datetime.strftime('%Y-%m-%d %H:%M:%S') if photo.exif_datetime else ""
                custom_date_str = photo.custom_datetime.strftime('%Y-%m-%d %H:%M:%S') if photo.custom_datetime else ""
                upload_date_str = photo.uploaded_at.strftime('%Y-%m-%d %H:%M:%S') if photo.uploaded_at else ""

                # URLs (relative paths)
                thumb_url = f"/photos/thumb/{photo.file_hash}.webp"
                medium_url = f"/photos/medium/{photo.file_hash}.webp"
                original_url = f"/photos/{photo.file_hash}{photo.file_extension}"

                # Row data - use append in write_only mode
                row_data = [
                    str(photo.id),
                    photo.title,
                    photo.description or "",
                    category_name,
                    tags_str,
                    photo.original_filename,
                    photo.file_hash,
                    photo.file_extension,
                    photo.file_size,
                    photo.width,
                    photo.height,
                    exif_date_str,
                    custom_date_str,
                    upload_date_str,
                    uploader_name,
                    thumb_url,
                    medium_url,
                    original_url
                ]

                ws.append(row_data)

            # Clear batch from memory
            del batch_photos
            gc.collect()

        # Save to temp file (not BytesIO)
        wb.save(temp_excel_path)

        # Generate filename with timestamp
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f"fotografie_export_{timestamp}.xlsx"

        # Stream file with iterator and auto-cleanup
        def iterfile():
            try:
                with open(temp_excel_path, 'rb') as f:
                    while chunk := f.read(65536):  # 64KB chunks
                        yield chunk
            finally:
                # Clean up temp file after streaming
                try:
                    os.unlink(temp_excel_path)
                except:
                    pass

        # Return as streaming response
        return StreamingResponse(
            iterfile(),
            media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            headers={
                'Content-Disposition': f'attachment; filename="{filename}"'
            }
        )
    except Exception as e:
        # Clean up temp file on error
        try:
            os.unlink(temp_excel_path)
        except:
            pass
        raise e

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8007)
