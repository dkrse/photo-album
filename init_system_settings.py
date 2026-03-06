#!/usr/bin/env python3
"""
Migration script to create system_settings table and add default values
"""
from database import engine, SessionLocal, SystemSettings
from sqlalchemy import text

def init_system_settings():
    """Create system_settings table and add default values"""
    with engine.connect() as conn:
        # Check if table exists
        result = conn.execute(text("""
            SELECT EXISTS (
                SELECT FROM information_schema.tables
                WHERE table_name = 'system_settings'
            )
        """))

        table_exists = result.scalar()

        if not table_exists:
            print("Creating system_settings table...")
            # Create table
            conn.execute(text("""
                CREATE TABLE system_settings (
                    key VARCHAR PRIMARY KEY,
                    value TEXT,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """))
            conn.commit()
            print("✓ Table created")
        else:
            print("✓ Table already exists")

    # Add default settings
    db = SessionLocal()
    try:
        # Check if map_tile_server setting exists
        existing = db.query(SystemSettings).filter(SystemSettings.key == 'map_tile_server').first()

        if not existing:
            default_tile_server = SystemSettings(
                key='map_tile_server',
                value='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
            )
            db.add(default_tile_server)
            db.commit()
            print("✓ Added default map_tile_server setting")
        else:
            print("✓ map_tile_server setting already exists")
    finally:
        db.close()

if __name__ == "__main__":
    init_system_settings()
