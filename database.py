from sqlalchemy import create_engine, Column, Integer, String, DateTime, Boolean, Text, ForeignKey, Table, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from sqlalchemy.dialects.postgresql import UUID
from decouple import config
import uuid
from datetime import datetime

DATABASE_URL = config('DATABASE_URL')

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

user_tags = Table(
    'user_tags',
    Base.metadata,
    Column('user_id', UUID(as_uuid=True), ForeignKey('users.id')),
    Column('tag_id', UUID(as_uuid=True), ForeignKey('tags.id'))
)

user_excluded_tags = Table(
    'user_excluded_tags',
    Base.metadata,
    Column('user_id', UUID(as_uuid=True), ForeignKey('users.id')),
    Column('tag_id', UUID(as_uuid=True), ForeignKey('tags.id'))
)

photo_tags = Table(
    'photo_tags',
    Base.metadata,
    Column('photo_id', UUID(as_uuid=True), ForeignKey('photos.id')),
    Column('tag_id', UUID(as_uuid=True), ForeignKey('tags.id'))
)

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_admin = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    allowed_tags = relationship("Tag", secondary=user_tags, back_populates="allowed_users")
    excluded_tags = relationship("Tag", secondary=user_excluded_tags, backref="excluded_by_users")

class Category(Base):
    __tablename__ = "categories"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, unique=True, index=True)
    description = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    photos = relationship("Photo", back_populates="category")

class Tag(Base):
    __tablename__ = "tags"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, unique=True, index=True)
    description = Column(Text)
    restricted = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    allowed_users = relationship("User", secondary=user_tags, back_populates="allowed_tags")
    photos = relationship("Photo", secondary=photo_tags, back_populates="tags")

class Photo(Base):
    __tablename__ = "photos"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String, index=True)
    description = Column(Text)
    file_hash = Column(String, unique=True, index=True)
    original_filename = Column(String)
    file_extension = Column(String)
    file_size = Column(Integer)
    width = Column(Integer)
    height = Column(Integer)
    exif_datetime = Column(DateTime)
    exif_data = Column(JSON)  # Will be deprecated, use PhotoExif table
    custom_datetime = Column(DateTime)
    uploaded_at = Column(DateTime, default=datetime.utcnow)
    uploaded_by = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    category_id = Column(UUID(as_uuid=True), ForeignKey("categories.id"))
    is_deleted = Column(Boolean, default=False)
    rating = Column(Integer, nullable=True)  # 1-5 stars, optional

    category = relationship("Category", back_populates="photos")
    uploader = relationship("User")
    tags = relationship("Tag", secondary=photo_tags, back_populates="photos")
    exif = relationship("PhotoExif", back_populates="photo", uselist=False, cascade="all, delete-orphan")

class PhotoExif(Base):
    __tablename__ = "photo_exif"

    photo_id = Column(UUID(as_uuid=True), ForeignKey("photos.id", ondelete="CASCADE"), primary_key=True)
    exif_data = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)

    photo = relationship("Photo", back_populates="exif")

class SystemSettings(Base):
    __tablename__ = "system_settings"

    key = Column(String, primary_key=True)
    value = Column(Text)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def create_tables():
    Base.metadata.create_all(bind=engine)