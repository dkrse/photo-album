// Pagination functionality

let currentPage = 1;
let totalPages = 1;
let totalPhotos = 0;
let totalPhotosSize = 0;
let photosPerPage = 24;
let randomSeed = null;

// Pagination settings
function initializePagination() {
    const savedPerPage = localStorage.getItem('photosPerPage');
    if (savedPerPage) {
        photosPerPage = savedPerPage === 'all' ? 0 : parseInt(savedPerPage);
    }
    
    updatePaginationUI();
}

function updatePaginationUI() {
    const paginationDiv = document.getElementById('pagination');
    const prevBtn = document.getElementById('prev-page');
    const nextBtn = document.getElementById('next-page');
    const currentPageSpan = document.getElementById('current-page');
    const totalPagesSpan = document.getElementById('total-pages');
    const totalPhotosSpan = document.getElementById('total-photos');

    // Update photos count in search section
    updatePhotosCount();

    // Hide pagination when showing all photos OR when there's only one page
    if (photosPerPage === 0 || totalPages <= 1) {
        paginationDiv.style.display = 'none';
        return;
    } else {
        paginationDiv.style.display = 'flex';
    }

    currentPageSpan.textContent = currentPage;
    totalPagesSpan.textContent = totalPages;
    totalPhotosSpan.textContent = totalPhotos;

    prevBtn.disabled = currentPage <= 1;
    nextBtn.disabled = currentPage >= totalPages;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function updatePhotosCount() {
    const photosCountSpan = document.getElementById('photos-count');
    if (!photosCountSpan) return;

    let countText = '';
    if (totalPhotos === 0) {
        countText = 'No photos';
    } else if (totalPhotos === 1) {
        countText = '1 photo';
    } else {
        countText = `${totalPhotos} photos`;
    }

    // Add total size
    if (totalPhotos > 0 && totalPhotosSize > 0) {
        countText += ' / ' + formatFileSize(totalPhotosSize);
    }

    photosCountSpan.textContent = countText;
}

function goToPage(page) {
    if (page < 1 || page > totalPages) return;
    currentPage = page;
    loadPhotos();
}

function nextPage() {
    if (currentPage < totalPages) {
        goToPage(currentPage + 1);
    }
}

function prevPage() {
    if (currentPage > 1) {
        goToPage(currentPage - 1);
    }
}

// Load photos function with pagination
async function loadPhotos() {
    const searchParams = new URLSearchParams();
    
    const search = document.getElementById('search-input').value.trim();
    if (search) searchParams.append('search', search);
    
    const categoryId = document.getElementById('filter-category').value;
    if (categoryId) searchParams.append('category_id', categoryId);
    
    const filterTagsContent = document.getElementById('filter-tags-content');
    const selectedTags = Array.from(filterTagsContent.querySelectorAll('input[type="checkbox"]:checked'))
        .map(checkbox => checkbox.value)
        .filter(value => value !== '');
    if (selectedTags.length > 0) {
        searchParams.append('tag_ids', selectedTags.join(','));
    }

    const excludeTagsContent = document.getElementById('exclude-tags-content');
    const excludedTags = Array.from(excludeTagsContent.querySelectorAll('input[type="checkbox"]:checked'))
        .map(checkbox => checkbox.value)
        .filter(value => value !== '');
    if (excludedTags.length > 0) {
        searchParams.append('exclude_tag_ids', excludedTags.join(','));
    }

    const dateFrom = document.getElementById('date-from').value;
    if (dateFrom) {
        // Convert from "d.m.Y" to ISO format "YYYY-MM-DD"
        const [day, month, year] = dateFrom.split('.');
        const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        searchParams.append('date_from', isoDate + 'T00:00:00');
    }

    const dateTo = document.getElementById('date-to').value;
    if (dateTo) {
        // Convert from "d.m.Y" to ISO format "YYYY-MM-DD"
        const [day, month, year] = dateTo.split('.');
        const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        searchParams.append('date_to', isoDate + 'T23:59:59');
    }

    const excludeDateFrom = document.getElementById('exclude-date-from').value;
    if (excludeDateFrom) {
        // Convert from "d.m.Y" to ISO format "YYYY-MM-DD"
        const [day, month, year] = excludeDateFrom.split('.');
        const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        searchParams.append('exclude_date_from', isoDate + 'T00:00:00');
    }

    const excludeDateTo = document.getElementById('exclude-date-to').value;
    if (excludeDateTo) {
        // Convert from "d.m.Y" to ISO format "YYYY-MM-DD"
        const [day, month, year] = excludeDateTo.split('.');
        const isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
        searchParams.append('exclude_date_to', isoDate + 'T23:59:59');
    }

    const ratingFrom = document.getElementById('filter-rating-from').value;
    if (ratingFrom) searchParams.append('rating_from', ratingFrom);

    const ratingTo = document.getElementById('filter-rating-to').value;
    if (ratingTo) searchParams.append('rating_to', ratingTo);

    const uploaded = document.getElementById('filter-uploaded').value;
    if (uploaded) {
        const now = new Date();
        let uploadedAfter;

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
            searchParams.append('uploaded_after', uploadedAfter.toISOString());
        }
    }

    // Add sorting parameter
    const sortBy = document.getElementById('sort-by');
    const sortByValue = sortBy && sortBy.value ? sortBy.value : 'random';
    searchParams.append('sort_by', sortByValue);

    // Generate random seed for random sorting (for stable pagination)
    if (sortByValue === 'random') {
        if (!randomSeed) {
            // Generate new seed on first load or after F5
            randomSeed = Math.random().toString(36).substring(2, 15);
        }
        searchParams.append('random_seed', randomSeed);
    } else {
        // Clear seed when not using random sorting
        randomSeed = null;
    }

    // Add pagination parameters
    searchParams.append('page', currentPage);
    searchParams.append('per_page', photosPerPage);
    
    try {
        const response = await fetch(`/photos?${searchParams}`, {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            const data = await response.json();
            
            if (data.photos) {
                // New pagination format
                totalPhotos = data.total;
                totalPhotosSize = data.total_size || 0;
                totalPages = data.total_pages;
                currentPage = data.page;
                currentPhotos = data.photos;
                window.currentPhotos = data.photos; // Make available globally for photo viewer

                // Display photos
                displayPhotos(data.photos);
            } else {
                // Old format fallback
                currentPhotos = data;
                window.currentPhotos = data; // Make available globally for photo viewer
                totalPhotos = data.length;
                totalPhotosSize = 0;
                totalPages = 1;
                currentPage = 1;

                // Display photos
                displayPhotos(data);
            }
            
            updatePaginationUI();
        } else {
            console.error('Error loading photos');
        }
    } catch (error) {
        console.error('Error loading photos:', error);
    }
}

// Settings management
async function saveUserSettings() {
    const photosPerPageValue = document.getElementById('photos-per-page').value;
    const showDescriptionsValue = document.getElementById('show-descriptions-setting').checked;
    const showSearchValue = document.getElementById('show-search-setting').checked;

    // Save to localStorage
    localStorage.setItem('photosPerPage', photosPerPageValue);
    localStorage.setItem('showDescriptions', showDescriptionsValue);
    localStorage.setItem('searchVisible', showSearchValue);

    // Update global variables
    photosPerPage = photosPerPageValue === 'all' ? 0 : parseInt(photosPerPageValue);
    showDescriptions = showDescriptionsValue;
    searchVisible = showSearchValue;

    // Save excluded tags to backend
    const excludedTagsContent = document.getElementById('excluded-tags-settings-content');
    const selectedExcludedTags = Array.from(excludedTagsContent.querySelectorAll('input[type="checkbox"]:checked'))
        .map(checkbox => checkbox.value);

    try {
        const response = await fetch('/user/excluded-tags', {
            method: 'POST',
            headers: {
                ...getAuthHeaders(),
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(selectedExcludedTags)
        });

        if (!response.ok) {
            throw new Error('Failed to save excluded tags');
        }
    } catch (error) {
        console.error('Error saving excluded tags:', error);
        alert('Error saving excluded tags');
        return;
    }

    // Apply settings
    currentPage = 1; // Reset to first page

    // Update UI
    updateCheckboxes();
    updateViewMode();
    updateSearchVisibility();

    // Reload user excluded tags and update tag filters
    if (typeof loadUserExcludedTags === 'function' && typeof updateTagSelections === 'function') {
        await loadUserExcludedTags();
        updateTagSelections();
    }

    // Reload photos with new pagination
    loadPhotos();

    // Close modal
    closeModal('display-settings-modal');

    alert('Settings saved');
}

async function loadUserSettings() {
    // Load pagination setting
    const savedPerPage = localStorage.getItem('photosPerPage') || '24';
    document.getElementById('photos-per-page').value = savedPerPage;

    // Load description setting
    const savedDescriptions = localStorage.getItem('showDescriptions');
    const descriptionsValue = savedDescriptions !== null ? savedDescriptions === 'true' : true;
    document.getElementById('show-descriptions-setting').checked = descriptionsValue;

    // Load search setting
    const savedSearch = localStorage.getItem('searchVisible');
    const searchValue = savedSearch !== null ? savedSearch === 'true' : true;
    document.getElementById('show-search-setting').checked = searchValue;

    // Apply settings
    photosPerPage = savedPerPage === 'all' ? 0 : parseInt(savedPerPage);
    showDescriptions = descriptionsValue;
    searchVisible = searchValue;

    // Load excluded tags from backend
    await loadExcludedTagsSettings();
}

async function loadExcludedTagsSettings() {
    try {
        const response = await fetch('/user/excluded-tags', {
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            throw new Error('Failed to load excluded tags');
        }

        const data = await response.json();
        const excludedTagIds = data.excluded_tags.map(tag => tag.id);

        // Populate dropdown
        const excludedTagsContent = document.getElementById('excluded-tags-settings-content');
        excludedTagsContent.innerHTML = '';

        data.all_tags.forEach(tag => {
            const checkbox = document.createElement('div');
            checkbox.className = 'tag-checkbox';
            checkbox.innerHTML = `
                <input type="checkbox" id="excluded-settings-tag-${tag.id}" value="${tag.id}"
                    ${excludedTagIds.includes(tag.id) ? 'checked' : ''}>
                <label for="excluded-settings-tag-${tag.id}">${tag.name}${tag.restricted ? ' (Restricted)' : ''}</label>
            `;
            excludedTagsContent.appendChild(checkbox);
        });

        // Update label
        updateExcludedTagsSettingsLabel();

        // Add change event listeners
        excludedTagsContent.addEventListener('change', updateExcludedTagsSettingsLabel);

        // Prevent scroll events from propagating to window (which would close the dropdown)
        excludedTagsContent.addEventListener('scroll', (e) => {
            e.stopPropagation();
        });
    } catch (error) {
        console.error('Error loading excluded tags:', error);
    }
}

function updateExcludedTagsSettingsLabel() {
    const excludedTagsContent = document.getElementById('excluded-tags-settings-content');
    const excludedTagsLabel = document.getElementById('excluded-tags-settings-label');

    if (!excludedTagsContent || !excludedTagsLabel) return;

    const checkedBoxes = excludedTagsContent.querySelectorAll('input[type="checkbox"]:checked');
    const count = checkedBoxes.length;

    if (count === 0) {
        excludedTagsLabel.textContent = 'No excluded tags';
    } else if (count === 1) {
        const tagName = checkedBoxes[0].nextElementSibling.textContent;
        excludedTagsLabel.textContent = tagName;
    } else {
        excludedTagsLabel.textContent = `Excluded (${count})`;
    }
}

function updateCheckboxes() {
    const searchCheckbox = document.getElementById('search-toggle-checkbox');
    const descriptionCheckbox = document.getElementById('description-toggle-checkbox');
    
    if (searchCheckbox) {
        searchCheckbox.checked = searchVisible;
    }
    
    if (descriptionCheckbox) {
        descriptionCheckbox.checked = showDescriptions;
    }
}

function updateViewMode() {
    const photoCards = document.querySelectorAll('.photo-card');
    photoCards.forEach(card => {
        if (showDescriptions) {
            card.classList.remove('compact');
        } else {
            card.classList.add('compact');
        }
    });
}

function updateSearchVisibility() {
    const searchSection = document.getElementById('search-section');
    if (searchVisible) {
        searchSection.classList.remove('hidden');
    } else {
        searchSection.classList.add('hidden');
    }
}

// Event listeners
document.getElementById('prev-page').addEventListener('click', prevPage);
document.getElementById('next-page').addEventListener('click', nextPage);
document.getElementById('save-settings-btn').addEventListener('click', saveUserSettings);

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    initializePagination();
    
    // Load settings on startup
    const savedPerPage = localStorage.getItem('photosPerPage');
    if (savedPerPage) {
        photosPerPage = savedPerPage === 'all' ? 0 : parseInt(savedPerPage);
    }
    
    const savedDescriptions = localStorage.getItem('showDescriptions');
    if (savedDescriptions !== null) {
        showDescriptions = savedDescriptions === 'true';
    }
    
    const savedSearch = localStorage.getItem('searchVisible');
    if (savedSearch !== null) {
        searchVisible = savedSearch === 'true';
        updateSearchVisibility();
    }

    // Event listener for excluded tags settings dropdown
    const excludedTagsSettingsHeader = document.getElementById('excluded-tags-settings-header');
    const excludedTagsSettingsDropdown = excludedTagsSettingsHeader ? excludedTagsSettingsHeader.closest('.tags-dropdown') : null;

    if (excludedTagsSettingsHeader && excludedTagsSettingsDropdown) {
        excludedTagsSettingsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            excludedTagsSettingsDropdown.classList.toggle('open');

            // Position dropdown for fixed positioning
            if (excludedTagsSettingsDropdown.classList.contains('open')) {
                const excludedTagsSettingsContent = document.getElementById('excluded-tags-settings-content');
                const rect = excludedTagsSettingsHeader.getBoundingClientRect();
                excludedTagsSettingsContent.style.top = (rect.bottom + 4) + 'px';
                excludedTagsSettingsContent.style.left = rect.left + 'px';
                excludedTagsSettingsContent.style.width = rect.width + 'px';
            }
        });
    }

    updateCheckboxes();
});