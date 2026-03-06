#!/usr/bin/env python3
"""
Migration script to add rating column to photos table
"""
from database import engine
from sqlalchemy import text

def add_rating_column():
    """Add rating column to photos table if it doesn't exist"""
    with engine.connect() as conn:
        # Check if column already exists
        result = conn.execute(text("""
            SELECT column_name
            FROM information_schema.columns
            WHERE table_name='photos' AND column_name='rating'
        """))

        if result.fetchone():
            print("Rating column already exists, skipping migration")
            return

        # Add the column
        conn.execute(text("""
            ALTER TABLE photos
            ADD COLUMN rating INTEGER
        """))
        conn.commit()

        print("Successfully added rating column to photos table")

if __name__ == "__main__":
    add_rating_column()
