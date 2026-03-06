let currentPhoto = null;

function showPhotoModal(photo) {
    currentPhoto = photo;
    const modal = document.getElementById('photo-modal');
    const modalImage = document.getElementById('modal-image');
    const modalTitle = document.getElementById('modal-title');
    const modalDescription = document.getElementById('modal-description');
    const modalInfo = document.getElementById('modal-info');

    modalImage.src = `/photos/${photo.file_hash}${photo.file_extension}`;
    modalTitle.textContent = photo.title;
    modalDescription.textContent = photo.description || 'No description';

    const displayDate = photo.exif_datetime || photo.custom_datetime || photo.uploaded_at;
    const formattedDate = new Date(displayDate).toLocaleString('en-GB', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
    const categoryName = photo.category ? photo.category.name : 'No category';

    // EXIF data section
    let exifHtml = '';
    if (photo.exif_datetime) {
        const exifDate = new Date(photo.exif_datetime).toLocaleString('en-GB', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
        exifHtml = `
            <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border-color);">
                <strong>EXIF data:</strong>
                <div style="margin-top: 0.5rem; font-size: 0.9rem;">
                    <div><strong>EXIF date:</strong> ${exifDate}</div>
                </div>
            </div>
        `;
    }

    modalInfo.innerHTML = `
        <div><strong>Category:</strong> ${categoryName}</div>
        <div><strong>Date:</strong> ${formattedDate}</div>
        <div><strong>Resolution:</strong> ${photo.width} × ${photo.height}</div>
        <div><strong>Size:</strong> ${formatFileSize(photo.file_size)}</div>
        <div><strong>Original filename:</strong> ${photo.original_filename}</div>
        ${exifHtml}
    `;

    modal.style.display = 'block';
}

function showEditModal() {
    const photo = photoViewer?.currentPhoto || currentPhoto;
    if (!photo) return;

    const modal = document.getElementById('edit-photo-modal');
    document.getElementById('edit-photo-id').value = photo.id;
    document.getElementById('edit-title').value = photo.title;
    document.getElementById('edit-description').value = photo.description || '';
    document.getElementById('edit-category').value = photo.category ? photo.category.id : '';
    document.getElementById('edit-rating').value = photo.rating || '';

    if (photo.custom_datetime) {
        const date = new Date(photo.custom_datetime);
        if (window.editDatetimePicker) {
            window.editDatetimePicker.setDate(date);
        }
    } else if (photo.exif_datetime) {
        const date = new Date(photo.exif_datetime);
        if (window.editDatetimePicker) {
            window.editDatetimePicker.setDate(date);
        }
    } else {
        if (window.editDatetimePicker) {
            window.editDatetimePicker.clear();
        }
    }

    // Set selected tags in checkboxes
    const editTagsContent = document.getElementById('edit-tags-content');
    if (editTagsContent && photo.tags) {
        const tagIds = photo.tags.map(tag => tag.id);
        editTagsContent.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
            checkbox.checked = tagIds.includes(checkbox.value);
        });
        updateEditTagsLabel();
    }

    modal.style.display = 'block';
}

async function updatePhoto(photoId, photoData) {
    try {
        const headers = {
            ...getAuthHeaders(),
            'Content-Type': 'application/json'
        };

        const response = await fetch(`/${photoId}/update`, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(photoData)
        });

        if (response.ok) {
            const updatedPhoto = await response.json();
            currentPhoto = updatedPhoto;
            closeModal('edit-photo-modal');
            closeModal('photo-modal');
            await loadPhotos();
            alert('Photo updated successfully');
        } else {
            const errorText = await response.text();
            console.error('Update failed:', response.status, errorText);
            try {
                const error = JSON.parse(errorText);
                alert('Error: ' + (error.detail || 'Failed to update photo'));
            } catch {
                alert('Error: ' + errorText);
            }
        }
    } catch (error) {
        console.error('Error updating photo:', error);
        alert('Connection error: ' + error.message);
    }
}

async function deletePhoto(photoId) {
    if (!confirm('Are you sure you want to delete this photo?')) return;

    try {
        const response = await fetch(`/${photoId}/delete`, {
            method: 'POST',
            headers: getAuthHeaders()
        });

        if (response.ok) {
            closeModal('photo-modal');
            await loadPhotos();
            alert('Photo deleted successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to delete photo'));
        }
    } catch (error) {
        console.error('Error deleting photo:', error);
        alert('Connection error');
    }
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function showExifModal() {
    const photo = photoViewer?.currentPhoto || currentPhoto;
    if (!photo) {
        console.error('No photo available');
        return;
    }

    console.log('Fetching EXIF for photo:', photo.id);

    try {
        const response = await fetch(`/${photo.id}/exif`, {
            headers: getAuthHeaders()
        });

        console.log('EXIF response status:', response.status);

        if (response.ok) {
            const data = await response.json();
            console.log('EXIF data received:', data);

            const exifContainer = document.getElementById('exif-data-content');
            exifContainer.innerHTML = '';

            // Check for GPS data and display map
            let latitude = null;
            let longitude = null;

            if (data.exif_data && Object.keys(data.exif_data).length > 0) {
                // Extract GPS coordinates
                const gpsLat = data.exif_data['Gps Latitude'] || data.exif_data['GPS Latitude'];
                const gpsLon = data.exif_data['Gps Longitude'] || data.exif_data['GPS Longitude'];

                if (gpsLat && gpsLon) {
                    latitude = parseGPSCoordinate(gpsLat);
                    longitude = parseGPSCoordinate(gpsLon);
                }

                // Sort keys alphabetically
                const sortedKeys = Object.keys(data.exif_data).sort();

                sortedKeys.forEach(key => {
                    const keyDiv = document.createElement('div');
                    keyDiv.textContent = key + ':';
                    exifContainer.appendChild(keyDiv);

                    const valueDiv = document.createElement('div');
                    valueDiv.textContent = data.exif_data[key];
                    exifContainer.appendChild(valueDiv);
                });
            } else {
                exifContainer.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; color: var(--secondary-color);">No EXIF data</div>';
            }

            // Display GPS map if coordinates are available
            if (latitude !== null && longitude !== null) {
                displayGPSMap(latitude, longitude);
            } else {
                document.getElementById('gps-map-container').style.display = 'none';
            }

            showModal('exif-modal');
        } else {
            const errorText = await response.text();
            console.error('EXIF fetch failed:', response.status, errorText);
            alert('Failed to load EXIF data: ' + response.status);
        }
    } catch (error) {
        console.error('Error loading EXIF data:', error);
        alert('Connection error: ' + error.message);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const showExifBtn = document.getElementById('show-exif-btn');
    if (showExifBtn) {
        showExifBtn.addEventListener('click', showExifModal);
    }

    const editPhotoForm = document.getElementById('edit-photo-form');
    if (editPhotoForm) {
        editPhotoForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const photoId = document.getElementById('edit-photo-id').value;

            // Get selected tags from checkboxes
            const selectedTags = [];
            document.querySelectorAll('#edit-tags-content input[type="checkbox"]:checked').forEach(checkbox => {
                selectedTags.push(checkbox.value);
            });

            const customDateTimeValue = document.getElementById('edit-custom-datetime').value;
            let customDateTime = null;
            if (customDateTimeValue) {
                // Convert from "d.m.Y H:i" to ISO format
                const [datePart, timePart] = customDateTimeValue.split(' ');
                const [day, month, year] = datePart.split('.');
                const isoDateTime = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${timePart}`;
                customDateTime = new Date(isoDateTime).toISOString();
            }

            const categoryValue = document.getElementById('edit-category').value;
            const ratingValue = document.getElementById('edit-rating').value;
            const photoData = {
                title: document.getElementById('edit-title').value,
                description: document.getElementById('edit-description').value,
                category_id: categoryValue && categoryValue.trim() !== '' ? categoryValue : null,
                tag_ids: selectedTags,
                custom_datetime: customDateTime,
                rating: ratingValue && ratingValue.trim() !== '' ? parseInt(ratingValue) : null
            };

            console.log('Updating photo with data:', photoData);
            await updatePhoto(photoId, photoData);
        });
    }
});

document.querySelectorAll('.close').forEach(closeBtn => {
    closeBtn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        modal.style.display = 'none';
    });
});

window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal') && e.target.id !== 'login-modal') {
        e.target.style.display = 'none';
    }
});

// GPS Map functions
let gpsMap = null;

function parseGPSCoordinate(coord) {
    // GPS coordinates can be in various formats:
    // "49.12345" (decimal)
    // "(49, 12, 34.56)" (degrees, minutes, seconds)
    // "[49.0, 12.0, 34.56]" (array format)

    if (typeof coord === 'number') {
        return coord;
    }

    if (typeof coord === 'string') {
        // Try decimal format first
        var decimal = parseFloat(coord);
        if (!isNaN(decimal)) {
            return decimal;
        }

        // Try DMS format: (degrees, minutes, seconds)
        var dmsMatch = coord.match(/\(?\[?(-?\d+(?:\.\d+)?),?\s*(-?\d+(?:\.\d+)?),?\s*(-?\d+(?:\.\d+)?)\]?\)?/);
        if (dmsMatch) {
            var degrees = parseFloat(dmsMatch[1]);
            var minutes = parseFloat(dmsMatch[2]);
            var seconds = parseFloat(dmsMatch[3]);
            return degrees + (minutes / 60) + (seconds / 3600);
        }
    }

    return null;
}

async function displayGPSMap(lat, lon) {
    var mapContainer = document.getElementById('gps-map-container');
    var mapElement = document.getElementById('gps-map');

    // Show map container
    mapContainer.style.display = 'block';

    // Remove existing map if any
    if (gpsMap) {
        gpsMap.remove();
        gpsMap = null;
    }

    // Get tile server URL from settings
    var tileServerUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    try {
        var response = await fetch('/settings/map_tile_server', {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            var data = await response.json();
            tileServerUrl = data.value || tileServerUrl;
        }
    } catch (error) {
        console.log('Using default tile server');
    }

    // Create map
    gpsMap = L.map('gps-map').setView([lat, lon], 13);

    // Add tile layer
    L.tileLayer(tileServerUrl, {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(gpsMap);

    // Add marker
    var marker = L.marker([lat, lon]).addTo(gpsMap);
    marker.bindPopup('<b>GPS coordinates</b><br>Lat: ' + lat.toFixed(6) + '<br>Lon: ' + lon.toFixed(6)).openPopup();

    // Fix map rendering issue (Leaflet needs this after modal opens)
    setTimeout(function() {
        gpsMap.invalidateSize();
    }, 100);
}