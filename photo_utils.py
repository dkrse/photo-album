import hashlib
import os
from datetime import datetime
from typing import Optional, Tuple
from PIL import Image, ExifTags
import exif
import gc

def calculate_file_hash(file_content: bytes) -> str:
    return hashlib.sha256(file_content).hexdigest()

def get_exif_datetime(file_path: str) -> Optional[datetime]:
    try:
        with open(file_path, 'rb') as f:
            image = exif.Image(f)
        
        if image.has_exif:
            if hasattr(image, 'datetime_original'):
                return datetime.strptime(image.datetime_original, '%Y:%m:%d %H:%M:%S')
            elif hasattr(image, 'datetime'):
                return datetime.strptime(image.datetime, '%Y:%m:%d %H:%M:%S')
    except Exception:
        try:
            image = Image.open(file_path)
            exifdata = image.getexif()
            
            for tag_id in exifdata:
                tag = ExifTags.TAGS.get(tag_id, tag_id)
                if tag == "DateTime":
                    return datetime.strptime(exifdata[tag_id], '%Y:%m:%d %H:%M:%S')
        except Exception:
            pass
    
    return None

def get_image_dimensions(file_path: str) -> Tuple[int, int]:
    with Image.open(file_path) as img:
        return img.size

def save_photo(file_content: bytes, file_hash: str, extension: str) -> str:
    photo_dir = "data/photos"
    os.makedirs(photo_dir, exist_ok=True)
    
    file_path = os.path.join(photo_dir, f"{file_hash}{extension}")
    
    if not os.path.exists(file_path):
        with open(file_path, 'wb') as f:
            f.write(file_content)
    
    return file_path

THUMBNAIL_SIZES = {
    'thumb': (200, 200),   # Grid mobile
    'small': (400, 400),   # Grid desktop
}

def create_thumbnails(source_path: str, file_hash: str, extension: str) -> dict:
    """Create multiple sized thumbnails in WebP format with memory optimization"""
    created_paths = {}

    # Process each thumbnail size separately to minimize memory usage
    for size_name, dimensions in THUMBNAIL_SIZES.items():
        size_dir = f"data/photos/{size_name}"
        os.makedirs(size_dir, exist_ok=True)

        webp_path = os.path.join(size_dir, f"{file_hash}.webp")

        # Skip if already exists
        if os.path.exists(webp_path):
            created_paths[size_name] = webp_path
            continue

        # Open image fresh for each thumbnail to avoid keeping full image in memory
        with Image.open(source_path) as img:
            # Convert to RGB only if needed
            if img.mode in ('RGBA', 'LA', 'P'):
                # Use convert() with background color - more memory efficient
                if img.mode == 'P':
                    img = img.convert('RGBA')
                # Create RGB version efficiently
                if img.mode in ('RGBA', 'LA'):
                    background = Image.new('RGB', img.size, (255, 255, 255))
                    background.paste(img, mask=img.split()[-1])
                    img = background
                else:
                    img = img.convert('RGB')

            # Create thumbnail in-place to avoid extra copy
            img.thumbnail(dimensions, Image.Resampling.LANCZOS)

            # Save as WebP
            img.save(webp_path, 'WEBP', quality=85, method=6)

        created_paths[size_name] = webp_path

        # Force garbage collection after each thumbnail
        gc.collect()

    return created_paths

def create_thumbnail(source_path: str, file_hash: str, extension: str, size: Tuple[int, int] = (300, 300)) -> str:
    """Legacy function for backward compatibility - creates only small thumbnail"""
    thumbnail_dir = "data/photos/small"
    os.makedirs(thumbnail_dir, exist_ok=True)

    thumbnail_path = os.path.join(thumbnail_dir, f"{file_hash}{extension}")

    if not os.path.exists(thumbnail_path):
        with Image.open(source_path) as img:
            img.thumbnail(size, Image.Resampling.LANCZOS)
            img.save(thumbnail_path, quality=85, optimize=True)

    return thumbnail_path

def is_image_file(filename: str) -> bool:
    allowed_extensions = {'.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.tiff'}
    return os.path.splitext(filename.lower())[1] in allowed_extensions

def get_all_exif_data(file_path: str) -> dict:
    exif_data = {}

    try:
        # Try with exif library first (more detailed)
        with open(file_path, 'rb') as f:
            image = exif.Image(f)

        if image.has_exif:
            # Get all available EXIF tags
            for attr in dir(image):
                if not attr.startswith('_') and attr not in ['has_exif', 'delete', 'delete_all', 'get', 'get_file', 'set']:
                    try:
                        value = getattr(image, attr)
                        # Format the attribute name nicely
                        key = attr.replace('_', ' ').title()
                        exif_data[key] = str(value)
                    except:
                        pass
    except Exception:
        # Fallback to PIL
        try:
            image = Image.open(file_path)
            exifdata = image.getexif()

            for tag_id in exifdata:
                tag = ExifTags.TAGS.get(tag_id, tag_id)
                data = exifdata.get(tag_id)

                # Decode bytes to string if needed
                if isinstance(data, bytes):
                    data = data.decode(errors='ignore')

                exif_data[str(tag)] = str(data)
        except Exception:
            pass

    return exif_data