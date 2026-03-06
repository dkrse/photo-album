# 📸 Photoalbum Manager

A web application for managing photographs with support for categories, tags, search, and advanced export features.

## 👤 Author

**krse**

## 📄 License

MIT License

Copyright (c) 2025 krse

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## ✨ Features

### 🔐 Authentication and Users
- User login with JWT token (24-hour expiration)
- Admin and user roles
- User management (admin only)
- Password change for users
- Bcrypt password hashing

### 📷 Photo Management
- **Photo upload** with automatic:
  - SHA256 hashing (duplicate detection)
  - EXIF data extraction (date, resolution, GPS coordinates, exposure, ISO, focal length)
  - Generation of 2 thumbnail sizes in WebP format (thumb: 200px, small: 400px)
  - Image dimension detection
- **Multi-upload with drag & drop:**
  - Upload multiple photos at once (Ctrl+click or drag & drop)
  - Visual upload area with drag & drop support
  - Selected files list before uploading
  - Real-time progress tracking for each photo
  - Automatic naming from filename
  - Shared metadata (description, category, tags) for all photos
- **Metadata:**
  - Title, description, category, tags
  - EXIF date, custom date, upload date
  - Uploader information
  - Rating (1-5 stars, optional)
- **Operations:**
  - Metadata editing
  - Photo deletion (soft delete)
  - Individual photo download
  - EXIF data display with interactive map (GPS)
- **Supported formats:** JPG, JPEG, PNG, GIF, BMP, WEBP

### 🗺️ GPS and Maps
- **Automatic GPS location display:**
  - Interactive map in EXIF modal (Leaflet.js)
  - Automatic GPS coordinate detection from EXIF data
  - Zoom, panning, marker with popup information
  - Support for multiple GPS coordinate formats (decimal, DMS)
- **Editable tile server URL:**
  - Admin can change the map server in system settings
  - Support for online services (OpenStreetMap, CartoDB, etc.)
  - Option for offline tile server (self-hosted)
  - URL examples directly in the admin interface

### 🔍 Search and Filtering
- Full-text search in title, description and original filename
- **Collapsible filters** - ability to hide/show filters for a cleaner view
- **Positive filtering:**
  - Categories (dropdown)
  - Tags (multi-select dropdown)
  - Date range (from-to)
  - Rating range (from-to, 1-5 stars)
  - Upload time (today, last 7/30/90 days)
- **Negative filtering (exclusion):**
  - Tag exclusion (🚫 Exclude tags multi-select) - photos with these tags will not appear
  - Date range exclusion (from-to) - photos from this period will not appear
- **Advanced sorting:**
  - Random (with stable seed for consistent pagination)
  - By title (A-Z / Z-A)
  - By size (largest → smallest / smallest → largest)
  - By date (newest → oldest / oldest → newest)
- Debounced search (300ms)
- Real-time results update
- Stable pagination - photos don't shuffle when browsing pages

### 🏷️ Categories and Tags
- **Categories:** Basic photo classification
- **Tags:**
  - Normal tags (visible to everyone)
  - Restricted tags (visible only to authorized users)
  - User access management for restricted tags (admin only)

### 📊 Export and Bulk Operations
- **ZIP export:**
  - Bulk photo download by filters
  - Optimized streaming (temp file + 64KB chunks)
  - Batch loading (50 photos at a time) - saves memory
  - Automatic file naming from photo title
  - Duplicate name detection
- **Excel export:**
  - Metadata export to XLSX
  - 18 columns (ID, title, description, category, tags, EXIF data, URLs...)
  - Write-only mode for efficiency
  - Batch loading (100 photos at a time)
  - Formatted header and date fields

### 🎨 User Interface
- **Dark/Light theme:** Automatic switching
- **Responsive design:** Mobile devices supported
- **Photo Viewer:**
  - Zoom (mouse wheel, +/- buttons)
  - Panning (drag and drop, arrows)
  - Fit to window / Original size
  - Navigation between photos (PgUp/PgDn, arrows)
  - Details and EXIF data display
  - Keyboard shortcuts (Escape, I, 0, 1, +, -)
- **Display settings:**
  - Photos per page (12, 24, 48, 96, all)
  - Show/hide descriptions
  - Show/hide search
  - **Excluded tags (permanent)** - user can set tags they don't want to see:
    - Photos with excluded tags will never appear
    - Excluded tags will also not appear in filters
    - Setting is saved to the database per user
- **Pagination:** Automatic with photo count and total size indicator (e.g. "152 photos / 25GB")
- **Admin panel:**
  - Alphabetical sorting (A-Z) in all lists
  - Scrollable lists (users, categories, tags)
  - Improved readability with large record counts
  - System settings (map tile server URL)
- **Optimized scrollbars:**
  - Custom styled scrollbars in modals
  - Consistent design in light/dark theme
  - Scrollable upload modals with many files

### 🔒 Security and Permissions
- Restricted tags - visible only to authorized users
- Photos with restricted tags are not shown to unauthorized users
- Admin panel for managing users, categories and tags
- HTTP Bearer token authentication

## 🛠️ Technologies Used

### Backend
- **Python 3.11**
- **FastAPI 0.104.1** - Async web framework
- **Uvicorn 0.24.0** - ASGI server
- **SQLAlchemy 2.0.23** - ORM
- **PostgreSQL** - Database (asyncpg 0.29.0, psycopg2-binary 2.9.9)
- **Pillow 10.1.0** - Image processing
- **exif 1.6.0** - EXIF data extraction
- **python-jose** - JWT tokens
- **passlib + bcrypt** - Password hashing
- **openpyxl 3.1.5** - Excel export
- **aiofiles 23.2.1** - Async file I/O

### Frontend
- **Vanilla JavaScript (ES5)** - Compatibility with older browsers
- **Jinja2 3.1.2** - Template engine
- **Flatpickr.js** - Date picker
- **Leaflet.js 1.9.4** - Interactive maps (GPS)
- **CSS3 with CSS Variables** - Responsive design, dark/light theme

### Deployment
- **Docker** - Containerization
- **Docker Compose** - Orchestration

## 📋 Requirements

- Docker & Docker Compose
- PostgreSQL database (can be external or in another container)
- 2GB RAM (recommended)
- Port 5102 (or other as configured)

## 🚀 Installation

### 1. Clone the repository

```bash
git clone <repository-url>
cd photoalbum-manager
```

### 2. Create `.env` file

```env
DATABASE_URL=postgresql://user:password@192.168.1.189/photoalbum_db
SECRET_KEY=your-secret-key-here-min-32-characters
```

### 3. Docker Compose configuration

Edit `docker-compose.yml` as needed:

```yaml
services:
    photoalbum-manager:
        build: .
        container_name: photoalbum-manager
        ports:
            - "5102:5102"
        volumes:
            - /mnt/data/media/photoalbum-01:/app/data/photos
            - ./logs:/app/logs
        restart: unless-stopped
```

### 4. Build and run

```bash
docker compose build
docker compose up -d
```

### 5. Access the application

Open your browser and go to: `http://localhost:5102`

### 6. First login

Create an admin directly in the database or via Python shell:

```bash
docker exec -it photoalbum-manager python3 -c "
from database import SessionLocal, User
from auth import get_password_hash

db = SessionLocal()
admin = User(
    username='admin',
    email='admin@example.com',
    hashed_password=get_password_hash('admin123'),
    is_admin=True
)
db.add(admin)
db.commit()
print('Admin created: admin / admin123')
"
```

## 📁 Project Structure

```
photoalbum-manager/
├── main.py              # FastAPI application, API endpoints
├── database.py          # SQLAlchemy models, database configuration
├── auth.py              # JWT authentication, password hashing
├── photo_utils.py       # Image processing, EXIF, thumbnails
├── requirements.txt     # Python dependencies
├── Dockerfile           # Docker image definition
├── docker-compose.yml   # Docker Compose configuration
├── .env                 # Environment variables (not in git!)
├── templates/
│   ├── base.html        # Base template
│   └── index.html       # Main page
├── static/
│   ├── style.css        # CSS styles, dark/light theme
│   ├── auth.js          # Authentication
│   ├── search.js        # Search, export, download
│   ├── pagination.js    # Pagination, photo loading
│   ├── photo-viewer.js  # Photo viewer modal
│   ├── upload.js        # Photo upload
│   ├── admin.js         # Admin panel
│   ├── modal.js         # Modal dialogs
│   ├── theme.js         # Dark/light theme
│   ├── ui-controls.js   # UI controls
│   ├── datetime-picker.js # Date picker
│   └── vendor/          # External libraries (Flatpickr)
├── data/
│   └── photos/          # Stored photographs (volume mount)
│       ├── thumb/       # 200px thumbnails (WebP)
│       └── small/       # 400px thumbnails (WebP)
└── logs/                # Application logs
```

## 🗄️ Database Schema

```sql
-- Users
users (id, username, email, hashed_password, is_admin, created_at)

-- Categories
categories (id, name, description, created_at)

-- Tags
tags (id, name, description, restricted, created_at)

-- User <-> Tags (M:N) - allowed tags
user_tags (user_id, tag_id)

-- User <-> Excluded Tags (M:N) - permanent exclusion
user_excluded_tags (user_id, tag_id)

-- Photos
photos (
    id, title, description, file_hash, original_filename,
    file_extension, file_size, width, height,
    exif_datetime, custom_datetime, uploaded_at,
    uploaded_by, category_id, is_deleted, rating
)

-- Photo <-> Tags (M:N)
photo_tags (photo_id, tag_id)

-- EXIF data
photo_exif (id, photo_id, exif_data)

-- System settings
system_settings (key, value, updated_at)
```

## ⚙️ Configuration

### Environment Variables (.env)

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@host/db` |
| `SECRET_KEY` | JWT signing key (min 32 characters) | `your-secret-key-here...` |

### Docker Compose limits

```yaml
deploy:
    resources:
        limits:
            cpus: '0.5'
            memory: 2G
        reservations:
            memory: 512M
```

## 🔧 API Endpoints

### Authentication
- `POST /login` - Login (returns JWT token)
- `GET /me` - Get current user info
- `POST /change-password` - Change password

### Photos
- `GET /photos` - List photos (with filters)
  - Positive: search, category_id, tag_ids, date_from, date_to, rating_from, rating_to, uploaded_after
  - Negative: exclude_tag_ids, exclude_date_from, exclude_date_to
  - Other: sort_by, random_seed, page, per_page
- `POST /upload` - Upload photo
- `PUT /{photo_id}` - Edit photo
- `POST /{photo_id}/delete` - Delete photo
- `GET /download/photo/{photo_id}` - Download photo
- `GET /{photo_id}/exif` - Photo EXIF data

### Export
- `GET /download/photos` - Bulk ZIP download (with filters)
- `GET /export/excel` - Excel export (with filters)

### Categories
- `GET /categories` - List categories
- `POST /categories` - Create category (admin)
- `PUT /categories/{id}` - Edit category (admin)
- `DELETE /categories/{id}` - Delete category (admin)

### Tags
- `GET /tags` - List tags
- `POST /tags` - Create tag (admin)
- `PUT /tags/{id}` - Edit tag (admin)
- `DELETE /tags/{id}` - Delete tag (admin)

### Users (Admin only)
- `GET /users` - List users
- `POST /users` - Create user
- `PUT /users/{id}` - Edit user
- `DELETE /users/{id}` - Delete user
- `GET /users/{id}/tags` - User's allowed tags
- `POST /users/{id}/tags` - Set user's allowed tags

### User Settings
- `GET /user/excluded-tags` - Get current user's excluded tags
- `POST /user/excluded-tags` - Set current user's excluded tags

### System Settings
- `GET /settings/{key}` - Get setting (all users)
- `PUT /settings/{key}?value={value}` - Update setting (admin)

## ⚠️ Limitations

### Technical
- **Maximum upload size:** No hardcoded limit, depends on web server
- **Supported formats:** JPG, JPEG, PNG, GIF, BMP, WEBP
- **Thumbnail format:** WebP only (space saving, faster loading)
- **JWT token expiration:** 24 hours (1440 minutes)
- **Database:** PostgreSQL only (SQLAlchemy dialect)

### Security
- **HTTP only:** No HTTPS (recommended to use reverse proxy with SSL)
- **Password fields on HTTP:** Browser warning (use HTTPS in production)
- **CORS:** Not configured (add if needed)
- **Rate limiting:** Not implemented

### Functional
- **Soft delete:** Deleted photos remain in the database (flag `is_deleted`)
- **File cleanup:** Physical files are not automatically deleted on soft delete
- **Duplicate detection:** By SHA256 hash (same file = rejected)
- **GPS map:** Requires internet connection (unless offline tile server is configured)
- **Bulk edit:** Not implemented (except for bulk upload)

### Performance
- **Memory usage:**
  - Idle: ~78 MB
  - Upload 20MP: ~200-250 MB
  - ZIP export 100 photos: ~200-300 MB
  - Excel export 1000 photos: ~150-200 MB
- **Optimizations:**
  - Batch loading in exports
  - Streaming responses
  - Temporary files instead of in-memory buffers
  - Progressive thumbnail generation

## 📝 Changelog

### v1.4.0 (2025-11-23)
- ✅ **Negative filters** - tag and date range exclusion from results
  - Tag exclusion (🚫 Exclude tags multi-select dropdown)
  - Date range exclusion (from-to)
- ✅ **Excluded tags in settings** - permanent tag exclusion per user
  - Photos with excluded tags will never appear
  - Excluded tags will also not appear in filters
  - Stored in database (user_excluded_tags table)
  - New API endpoints: GET/POST /user/excluded-tags
- ✅ **Rating range** - rating filter from-to instead of just minimum
  - Two selects: "Rating from" and "Rating to"
  - More precise filtering (e.g. 2-4 stars)
- ✅ **Upload time filter** - filtering by upload date
  - Today, last 7/30/90 days
- ✅ **Collapsible filters** - ability to hide/show filters
  - Button "▼ Show filters / ▲ Hide filters"
  - Filters hidden by default for a cleaner view
  - Smooth CSS transitions
- ✅ **Improved tag dropdowns** - better usability
  - Fixed positioning with dynamic position calculation
  - Scrolling inside dropdown without closing
  - Increased max height (500px)
  - Z-index 99999 for always visible dropdowns

### v1.3.0 (2025-11-23)
- ✅ **GPS map** - automatic interactive map display for photos with GPS coordinates
- ✅ **Leaflet.js integration** - fully functional map with zoom, pan, markers
- ✅ **System settings** - admin can edit the map tile server URL
- ✅ **Online/offline tile server** - support for OpenStreetMap, CartoDB, self-hosted solutions
- ✅ **24-hour JWT session** - extended expiration from 30 minutes to 24 hours
- ✅ **GPS format parsing** - support for decimal, DMS and array GPS coordinate formats

### v1.2.0 (2025-11-22)
- ✅ **Rating system** - photo rating 1-5 stars (optional)
- ✅ **Rating filter** - photo filtering by rating
- ✅ **Total photo size** - display of photo count and total size (e.g. "152 photos / 25GB")
- ✅ **Thumbnail optimization** - removed medium (800px) thumbnails, kept only thumb (200px) and small (400px)
- ✅ **UX improvements** - removed tag display from photo descriptions (simplified design)
- ✅ **Improved search** - searching in original filename as well

### v1.1.0 (2025-11-22)
- ✅ **Multi-upload with drag & drop** - uploading multiple photos at once
- ✅ **Progress tracking** - real-time progress indicators for each upload
- ✅ **Advanced sorting** - bidirectional sorting (A-Z, Z-A) for title, size, date
- ✅ **Stable pagination** - random seed for consistent pagination with random sorting
- ✅ **Alphabetical sorting** - all admin lists sorted A-Z
- ✅ **Optimized scrollbars** - custom styles in modals and admin panels
- ✅ **UX improvements** - scrollable lists, cleaner admin interface

### v1.0.0 (2025-11-22)
- ✅ Core feature implementation
- ✅ Memory optimization (ZIP/Excel/Upload)
- ✅ ES5 compatibility for older browsers
- ✅ Dark/Light theme
- ✅ Photo viewer with zoom/pan
- ✅ Bulk export (ZIP, Excel)
- ✅ Restricted tags with access control

## 🐛 Known Issues

- HTTPS required in production (password fields warning)
- Duplicate ID warning in HTML (`#new-password`)
- No categories/tags on first run (admin needs to create them)

## 🤝 Support

For issues and feature requests, create an issue in the repository.

---

**Author:** krse
**Version:** 1.4.0
**Last updated:** 2025-11-23
