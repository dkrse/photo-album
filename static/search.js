// Search functionality - ES5 compatible
var currentPhotos = [];
window.currentPhotos = []; // Make available globally for photo viewer
var searchTimeout = null;

function displayPhotos(photos) {
    var grid = document.getElementById('photos-grid');
    grid.innerHTML = '';

    if (photos.length === 0) {
        grid.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 2rem; color: var(--secondary-color);">No photos found</div>';
        return;
    }

    photos.forEach(function(photo) {
        var photoCard = document.createElement('div');
        photoCard.className = showDescriptions ? 'photo-card' : 'photo-card compact';

        var displayDate = photo.exif_datetime || photo.custom_datetime || photo.uploaded_at;
        var date = new Date(displayDate);
        var formattedDate = date.toLocaleString('en-GB', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });

        var categoryName = photo.category ? photo.category.name : 'No category';

        photoCard.innerHTML =
            '<img src="/photos/small/' + photo.file_hash + '.webp"' +
            ' srcset="/photos/thumb/' + photo.file_hash + '.webp 200w, /photos/small/' + photo.file_hash + '.webp 400w"' +
            ' sizes="(max-width: 768px) 200px, 400px"' +
            ' alt="' + photo.title + '"' +
            ' class="photo-thumbnail"' +
            ' loading="lazy"' +
            ' data-photo-id="' + photo.id + '">' +
            '<div class="photo-info">' +
            '<div class="photo-actions">' +
            '<button class="photo-action-btn download-btn" onclick="event.stopPropagation(); downloadPhoto(\'' + photo.id + '\')" title="Download">⬇️</button>' +
            '<button class="photo-action-btn edit-btn" onclick="event.stopPropagation(); editPhotoFromGrid(\'' + photo.id + '\')" title="Edit">✏️</button>' +
            '<button class="photo-action-btn delete-btn" onclick="event.stopPropagation(); deletePhotoFromGrid(\'' + photo.id + '\')" title="Delete">🗑️</button>' +
            '</div>' +
            '<div class="photo-title">' + photo.title + '</div>' +
            '<div class="photo-description">' + (photo.description || 'No description') + '</div>' +
            '<div class="photo-meta">' +
            '<div>Category: ' + categoryName + '</div>' +
            '<div>Date: ' + formattedDate + '</div>' +
            '</div>' +
            '</div>';

        // Add click event only to the image
        var img = photoCard.querySelector('.photo-thumbnail');
        img.addEventListener('click', function() { showPhotoModal(photo); });

        grid.appendChild(photoCard);
    });
}

function debounceSearch() {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(function() {
        if (typeof loadPhotos !== 'undefined') {
            loadPhotos();
        }
    }, 300);
}

function clearFilters() {
    document.getElementById('search-input').value = '';
    document.getElementById('filter-category').value = '';
    document.getElementById('filter-rating-from').value = '';
    document.getElementById('filter-rating-to').value = '';
    document.getElementById('filter-uploaded').value = '';

    // Reset sort to random
    var sortBy = document.getElementById('sort-by');
    if (sortBy) {
        sortBy.value = 'random';
    }

    // Reset random seed to generate new random order
    if (typeof randomSeed !== 'undefined') {
        randomSeed = null;
    }

    // Clear Flatpickr date pickers
    if (window.dateFromPicker) {
        window.dateFromPicker.clear();
    }
    if (window.dateToPicker) {
        window.dateToPicker.clear();
    }
    if (window.excludeDateFromPicker) {
        window.excludeDateFromPicker.clear();
    }
    if (window.excludeDateToPicker) {
        window.excludeDateToPicker.clear();
    }

    var filterTagsContent = document.getElementById('filter-tags-content');
    if (filterTagsContent) {
        filterTagsContent.querySelectorAll('input[type="checkbox"]').forEach(function(checkbox) {
            checkbox.checked = false;
        });
        updateFilterTagsLabel();
    }

    var excludeTagsContent = document.getElementById('exclude-tags-content');
    if (excludeTagsContent) {
        excludeTagsContent.querySelectorAll('input[type="checkbox"]').forEach(function(checkbox) {
            checkbox.checked = false;
        });
        updateExcludeTagsLabel();
    }

    if (typeof loadPhotos !== 'undefined') {
        loadPhotos();
    }
}

function editPhotoFromGrid(photoId) {
    var photo = currentPhotos.find(function(p) { return p.id === photoId; });
    if (photo) {
        currentPhoto = photo;
        showEditModal();
    }
}

function deletePhotoFromGrid(photoId) {
    if (!confirm('Are you sure you want to delete this photo?')) return;

    fetch('/' + photoId + '/delete', {
        method: 'POST',
        headers: getAuthHeaders()
    }).then(function(response) {
        if (response.ok) {
            if (typeof loadPhotos !== 'undefined') {
                return loadPhotos().then(function() {
                    alert('Photo deleted successfully');
                });
            } else {
                alert('Photo deleted successfully');
            }
        } else {
            return response.json().then(function(error) {
                alert('Error: ' + (error.detail || 'Failed to delete photo'));
            });
        }
    }).catch(function(error) {
        console.error('Error deleting photo:', error);
        alert('Connection error');
    });
}

// Download single photo
function downloadPhoto(photoId) {
    // Create download link using the download endpoint with photo ID
    // Backend will return the file with readable filename from database
    var url = '/download/photo/' + photoId;
    var a = document.createElement('a');
    a.href = url;

    // Backend handles filename from database title
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Excel export functionality
function exportToExcel() {
    // Build query parameters from current filters
    var params = new URLSearchParams();

    var searchInput = document.getElementById('search-input').value;
    if (searchInput) {
        params.append('search', searchInput);
    }

    var categorySelect = document.getElementById('filter-category').value;
    if (categorySelect) {
        params.append('category_id', categorySelect);
    }

    // Get selected tags
    var tagCheckboxes = document.querySelectorAll('#filter-tags-content input[type="checkbox"]:checked');
    var selectedTags = [];
    for (var i = 0; i < tagCheckboxes.length; i++) {
        selectedTags.push(tagCheckboxes[i].value);
    }
    if (selectedTags.length > 0) {
        params.append('tag_ids', selectedTags.join(','));
    }

    // Get excluded tags
    var excludeTagCheckboxes = document.querySelectorAll('#exclude-tags-content input[type="checkbox"]:checked');
    var excludedTags = [];
    for (var i = 0; i < excludeTagCheckboxes.length; i++) {
        excludedTags.push(excludeTagCheckboxes[i].value);
    }
    if (excludedTags.length > 0) {
        params.append('exclude_tag_ids', excludedTags.join(','));
    }

    var dateFrom = document.getElementById('date-from').value;
    if (dateFrom) {
        params.append('date_from', dateFrom);
    }

    var dateTo = document.getElementById('date-to').value;
    if (dateTo) {
        params.append('date_to', dateTo);
    }

    var excludeDateFrom = document.getElementById('exclude-date-from').value;
    if (excludeDateFrom) {
        params.append('exclude_date_from', excludeDateFrom);
    }

    var excludeDateTo = document.getElementById('exclude-date-to').value;
    if (excludeDateTo) {
        params.append('exclude_date_to', excludeDateTo);
    }

    var ratingFrom = document.getElementById('filter-rating-from').value;
    if (ratingFrom) {
        params.append('rating_from', ratingFrom);
    }

    var ratingTo = document.getElementById('filter-rating-to').value;
    if (ratingTo) {
        params.append('rating_to', ratingTo);
    }

    var uploaded = document.getElementById('filter-uploaded').value;
    if (uploaded) {
        var now = new Date();
        var uploadedAfter;

        if (uploaded === 'today') {
            uploadedAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        } else if (uploaded === 'week') {
            uploadedAfter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        } else if (uploaded === 'month') {
            uploadedAfter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        } else if (uploaded === 'quarter') {
            uploadedAfter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        }

        if (uploadedAfter) {
            params.append('uploaded_after', uploadedAfter.toISOString());
        }
    }

    // Show loading indicator
    var exportBtn = document.getElementById('export-excel-btn');
    var originalText = exportBtn.innerHTML;
    exportBtn.innerHTML = '⏳ Generating...';
    exportBtn.disabled = true;

    // Fetch Excel file
    fetch('/export/excel?' + params.toString(), {
        method: 'GET',
        headers: getAuthHeaders()
    }).then(function(response) {
        if (response.ok) {
            // Get filename from Content-Disposition header
            var contentDisposition = response.headers.get('Content-Disposition');
            var filename = 'photos_export.xlsx';
            if (contentDisposition) {
                var filenameMatch = contentDisposition.match(/filename="([^"]+)"/);
                if (filenameMatch) {
                    filename = filenameMatch[1];
                }
            }

            // Download file
            return response.blob().then(function(blob) {
                var url = window.URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                alert('Excel file downloaded successfully!');
            });
        } else {
            return response.json().then(function(error) {
                alert('Error: ' + (error.detail || 'Failed to export data'));
            });
        }
    }).catch(function(error) {
        console.error('Error exporting to Excel:', error);
        alert('Connection error');
    }).finally(function() {
        // Restore button
        exportBtn.innerHTML = originalText;
        exportBtn.disabled = false;
    });
}

// Bulk download photos as ZIP
function downloadPhotosZip() {
    // Build query parameters from current filters
    var params = new URLSearchParams();

    var searchInput = document.getElementById('search-input').value;
    if (searchInput) {
        params.append('search', searchInput);
    }

    var categorySelect = document.getElementById('filter-category').value;
    if (categorySelect) {
        params.append('category_id', categorySelect);
    }

    // Get selected tags
    var tagCheckboxes = document.querySelectorAll('#filter-tags-content input[type="checkbox"]:checked');
    var selectedTags = [];
    for (var i = 0; i < tagCheckboxes.length; i++) {
        selectedTags.push(tagCheckboxes[i].value);
    }
    if (selectedTags.length > 0) {
        params.append('tag_ids', selectedTags.join(','));
    }

    // Get excluded tags
    var excludeTagCheckboxes = document.querySelectorAll('#exclude-tags-content input[type="checkbox"]:checked');
    var excludedTags = [];
    for (var i = 0; i < excludeTagCheckboxes.length; i++) {
        excludedTags.push(excludeTagCheckboxes[i].value);
    }
    if (excludedTags.length > 0) {
        params.append('exclude_tag_ids', excludedTags.join(','));
    }

    var dateFrom = document.getElementById('date-from').value;
    if (dateFrom) {
        params.append('date_from', dateFrom);
    }

    var dateTo = document.getElementById('date-to').value;
    if (dateTo) {
        params.append('date_to', dateTo);
    }

    var excludeDateFrom = document.getElementById('exclude-date-from').value;
    if (excludeDateFrom) {
        params.append('exclude_date_from', excludeDateFrom);
    }

    var excludeDateTo = document.getElementById('exclude-date-to').value;
    if (excludeDateTo) {
        params.append('exclude_date_to', excludeDateTo);
    }

    var ratingFrom = document.getElementById('filter-rating-from').value;
    if (ratingFrom) {
        params.append('rating_from', ratingFrom);
    }

    var ratingTo = document.getElementById('filter-rating-to').value;
    if (ratingTo) {
        params.append('rating_to', ratingTo);
    }

    var uploaded = document.getElementById('filter-uploaded').value;
    if (uploaded) {
        var now = new Date();
        var uploadedAfter;

        if (uploaded === 'today') {
            uploadedAfter = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        } else if (uploaded === 'week') {
            uploadedAfter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        } else if (uploaded === 'month') {
            uploadedAfter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        } else if (uploaded === 'quarter') {
            uploadedAfter = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        }

        if (uploadedAfter) {
            params.append('uploaded_after', uploadedAfter.toISOString());
        }
    }

    // Show loading indicator
    var downloadBtn = document.getElementById('download-photos-btn');
    var originalText = downloadBtn.innerHTML;
    downloadBtn.innerHTML = '⏳ Generating ZIP...';
    downloadBtn.disabled = true;

    // Fetch ZIP file
    fetch('/download/photos?' + params.toString(), {
        method: 'GET',
        headers: getAuthHeaders()
    }).then(function(response) {
        if (response.ok) {
            // Get filename from Content-Disposition header
            var contentDisposition = response.headers.get('Content-Disposition');
            var filename = 'photos.zip';
            if (contentDisposition) {
                var filenameMatch = contentDisposition.match(/filename="?(.+)"?/);
                if (filenameMatch) {
                    filename = filenameMatch[1];
                }
            }

            // Download file
            return response.blob().then(function(blob) {
                var url = window.URL.createObjectURL(blob);
                var a = document.createElement('a');
                a.href = url;
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                window.URL.revokeObjectURL(url);
                document.body.removeChild(a);

                alert('ZIP file downloaded successfully!');
            });
        } else {
            return response.json().then(function(error) {
                alert('Error: ' + (error.detail || 'Failed to download photos'));
            });
        }
    }).catch(function(error) {
        console.error('Error downloading photos:', error);
        alert('Connection error');
    }).finally(function() {
        // Restore button
        downloadBtn.innerHTML = originalText;
        downloadBtn.disabled = false;
    });
}

// Toggle filters visibility
function toggleFilters() {
    var filtersContainer = document.getElementById('filters-container');
    var toggleBtn = document.getElementById('toggle-filters');

    if (filtersContainer && toggleBtn) {
        filtersContainer.classList.toggle('filters-hidden');

        if (filtersContainer.classList.contains('filters-hidden')) {
            toggleBtn.innerHTML = '▼ Show filters';
        } else {
            toggleBtn.innerHTML = '▲ Hide filters';
        }
    }
}

// Add event listeners
document.addEventListener('DOMContentLoaded', function() {
    // Toggle filters button
    var toggleFiltersBtn = document.getElementById('toggle-filters');
    if (toggleFiltersBtn) {
        toggleFiltersBtn.addEventListener('click', toggleFilters);
    }

    // Search and filter listeners (loadPhotos is defined in pagination.js which loads after this)
    var searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.addEventListener('input', debounceSearch);
    }

    var filterCategory = document.getElementById('filter-category');
    if (filterCategory) {
        filterCategory.addEventListener('change', function() {
            if (typeof loadPhotos !== 'undefined') {
                loadPhotos();
            }
        });
    }

    var filterRatingFrom = document.getElementById('filter-rating-from');
    if (filterRatingFrom) {
        filterRatingFrom.addEventListener('change', function() {
            if (typeof loadPhotos !== 'undefined') {
                loadPhotos();
            }
        });
    }

    var filterRatingTo = document.getElementById('filter-rating-to');
    if (filterRatingTo) {
        filterRatingTo.addEventListener('change', function() {
            if (typeof loadPhotos !== 'undefined') {
                loadPhotos();
            }
        });
    }

    var filterUploaded = document.getElementById('filter-uploaded');
    if (filterUploaded) {
        filterUploaded.addEventListener('change', function() {
            if (typeof loadPhotos !== 'undefined') {
                loadPhotos();
            }
        });
    }

    var sortBy = document.getElementById('sort-by');
    if (sortBy) {
        sortBy.addEventListener('change', function() {
            // Reset random seed when changing sorting
            if (typeof randomSeed !== 'undefined') {
                randomSeed = null;
            }
            if (typeof loadPhotos !== 'undefined') {
                loadPhotos();
            }
        });
    }

    var clearFiltersBtn = document.getElementById('clear-filters');
    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', clearFilters);
    }

    // Export and download listeners
    var exportBtn = document.getElementById('export-excel-btn');
    if (exportBtn) {
        exportBtn.addEventListener('click', exportToExcel);
    }

    var downloadBtn = document.getElementById('download-photos-btn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', downloadPhotosZip);
    }
});
