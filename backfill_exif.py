from database import SessionLocal, Photo
from photo_utils import get_all_exif_data
import os

def backfill_exif_data():
    """Backfill EXIF data for existing photos"""
    db = SessionLocal()
    try:
        photos = db.query(Photo).filter(Photo.is_deleted == False, Photo.exif_data == None).all()

        print(f"Found {len(photos)} photos without EXIF data")

        for i, photo in enumerate(photos, 1):
            file_path = os.path.join("data/photos", f"{photo.file_hash}{photo.file_extension}")

            if os.path.exists(file_path):
                print(f"[{i}/{len(photos)}] Processing {photo.title}...")
                exif_data = get_all_exif_data(file_path)

                if exif_data:
                    photo.exif_data = exif_data
                    print(f"  ✓ Added {len(exif_data)} EXIF fields")
                else:
                    print(f"  - No EXIF data found")
            else:
                print(f"[{i}/{len(photos)}] File not found: {photo.title}")

        db.commit()
        print("\nBackfill completed!")

    except Exception as e:
        print(f"Error: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    backfill_exif_data()
