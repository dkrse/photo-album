let availableCategories = [];
let availableTags = [];
let userExcludedTagIds = []; // User's excluded tags from settings

async function loadCategories() {
    try {
        const response = await fetch('/categories');
        if (response.ok) {
            availableCategories = await response.json();
            console.log('Loaded categories:', availableCategories.length);
            updateCategorySelects();
        } else {
            console.error('Failed to load categories, status:', response.status);
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

async function loadTags() {
    try {
        const response = await fetch('/tags', {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            availableTags = await response.json();
            // Sort tags alphabetically by name
            availableTags.sort((a, b) => a.name.localeCompare(b.name, 'sk'));
            console.log('Loaded tags:', availableTags.length);

            // Load user's excluded tags before updating selections
            await loadUserExcludedTags();
            updateTagSelections();
        } else {
            console.error('Failed to load tags, status:', response.status);
        }
    } catch (error) {
        console.error('Error loading tags:', error);
    }
}

async function loadUserExcludedTags() {
    try {
        const response = await fetch('/user/excluded-tags', {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            const data = await response.json();
            userExcludedTagIds = data.excluded_tags.map(tag => tag.id);
            console.log('Loaded user excluded tags:', userExcludedTagIds.length);
        } else {
            console.error('Failed to load user excluded tags');
            userExcludedTagIds = [];
        }
    } catch (error) {
        console.error('Error loading user excluded tags:', error);
        userExcludedTagIds = [];
    }
}

function updateCategorySelects() {
    const selects = ['photo-category', 'filter-category', 'edit-category'];

    selects.forEach(selectId => {
        const select = document.getElementById(selectId);
        if (select) {
            const currentValue = select.value;

            // Set default option based on select type
            if (selectId === 'filter-category') {
                select.innerHTML = '<option value="">All categories</option>';
            } else {
                select.innerHTML = '<option value="">No category</option>';
            }

            // Add categories sorted alphabetically
            const sortedCategories = [...availableCategories].sort((a, b) =>
                a.name.localeCompare(b.name, 'sk')
            );

            sortedCategories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                select.appendChild(option);
            });

            select.value = currentValue;
        }
    });
}

function updateTagSelections() {
    // Update checkbox container for upload modal
    const uploadContainer = document.getElementById('upload-tags-content');
    if (uploadContainer) {
        // Get currently selected values
        const selectedValues = Array.from(uploadContainer.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => cb.value);

        uploadContainer.innerHTML = '';

        availableTags.forEach(tag => {
            const checkbox = document.createElement('div');
            checkbox.className = 'tag-checkbox';
            checkbox.innerHTML = `
                <input type="checkbox" id="upload-tag-${tag.id}" name="tags" value="${tag.id}"
                    ${selectedValues.includes(tag.id) ? 'checked' : ''}>
                <label for="upload-tag-${tag.id}">${tag.name}${tag.restricted ? ' (Restricted)' : ''}</label>
            `;
            uploadContainer.appendChild(checkbox);
        });

        console.log('Updated upload tags with', availableTags.length, 'tags');
        updateUploadTagsLabel();
    }

    // Update edit tags checkboxes
    const editContainer = document.getElementById('edit-tags-content');
    if (editContainer) {
        // Get currently selected values
        const selectedValues = Array.from(editContainer.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => cb.value);

        editContainer.innerHTML = '';

        availableTags.forEach(tag => {
            const checkbox = document.createElement('div');
            checkbox.className = 'tag-checkbox';
            checkbox.innerHTML = `
                <input type="checkbox" id="edit-tag-${tag.id}" name="tags" value="${tag.id}"
                    ${selectedValues.includes(tag.id) ? 'checked' : ''}>
                <label for="edit-tag-${tag.id}">${tag.name}${tag.restricted ? ' (Restricted)' : ''}</label>
            `;
            editContainer.appendChild(checkbox);
        });

        console.log('Updated edit tags with', availableTags.length, 'tags');
        updateEditTagsLabel();
    }

    // Update filter tags dropdown
    const filterTagsContent = document.getElementById('filter-tags-content');
    if (filterTagsContent) {
        // Get currently selected values
        const selectedValues = Array.from(filterTagsContent.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => cb.value);

        filterTagsContent.innerHTML = '';

        // Filter out user's excluded tags
        const visibleTags = availableTags.filter(tag => !userExcludedTagIds.includes(tag.id));

        visibleTags.forEach(tag => {
            const checkbox = document.createElement('div');
            checkbox.className = 'tag-checkbox';
            checkbox.innerHTML = `
                <input type="checkbox" id="filter-tag-${tag.id}" name="filter-tags" value="${tag.id}"
                    ${selectedValues.includes(tag.id) ? 'checked' : ''}>
                <label for="filter-tag-${tag.id}">${tag.name}${tag.restricted ? ' (Restricted)' : ''}</label>
            `;
            filterTagsContent.appendChild(checkbox);
        });

        console.log('Updated filter tags with', visibleTags.length, 'tags (excluded:', userExcludedTagIds.length, ')');
        updateFilterTagsLabel();
    }

    // Update exclude tags dropdown
    const excludeTagsContent = document.getElementById('exclude-tags-content');
    if (excludeTagsContent) {
        // Get currently selected values
        const selectedValues = Array.from(excludeTagsContent.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => cb.value);

        excludeTagsContent.innerHTML = '';

        // Filter out user's excluded tags
        const visibleTags = availableTags.filter(tag => !userExcludedTagIds.includes(tag.id));

        visibleTags.forEach(tag => {
            const checkbox = document.createElement('div');
            checkbox.className = 'tag-checkbox';
            checkbox.innerHTML = `
                <input type="checkbox" id="exclude-tag-${tag.id}" name="exclude-tags" value="${tag.id}"
                    ${selectedValues.includes(tag.id) ? 'checked' : ''}>
                <label for="exclude-tag-${tag.id}">${tag.name}${tag.restricted ? ' (Restricted)' : ''}</label>
            `;
            excludeTagsContent.appendChild(checkbox);
        });

        console.log('Updated exclude tags with', visibleTags.length, 'tags (excluded:', userExcludedTagIds.length, ')');
        updateExcludeTagsLabel();
    }
}

function updateFilterTagsLabel() {
    const filterTagsContent = document.getElementById('filter-tags-content');
    const filterTagsLabel = document.getElementById('filter-tags-label');

    if (!filterTagsContent || !filterTagsLabel) return;

    const checkedBoxes = filterTagsContent.querySelectorAll('input[type="checkbox"]:checked');
    const count = checkedBoxes.length;

    if (count === 0) {
        filterTagsLabel.textContent = 'All tags';
    } else if (count === 1) {
        const tagName = checkedBoxes[0].nextElementSibling.textContent;
        filterTagsLabel.textContent = tagName;
    } else {
        filterTagsLabel.textContent = `Selected (${count})`;
    }
}

function updateExcludeTagsLabel() {
    const excludeTagsContent = document.getElementById('exclude-tags-content');
    const excludeTagsLabel = document.getElementById('exclude-tags-label');

    if (!excludeTagsContent || !excludeTagsLabel) return;

    const checkedBoxes = excludeTagsContent.querySelectorAll('input[type="checkbox"]:checked');
    const count = checkedBoxes.length;

    if (count === 0) {
        excludeTagsLabel.textContent = '🚫 Exclude tags';
    } else if (count === 1) {
        const tagName = checkedBoxes[0].nextElementSibling.textContent;
        excludeTagsLabel.textContent = `🚫 ${tagName}`;
    } else {
        excludeTagsLabel.textContent = `🚫 Excluded (${count})`;
    }
}

function updateUploadTagsLabel() {
    const uploadTagsContent = document.getElementById('upload-tags-content');
    const uploadTagsLabel = document.getElementById('upload-tags-label');

    if (!uploadTagsContent || !uploadTagsLabel) return;

    const checkedBoxes = uploadTagsContent.querySelectorAll('input[type="checkbox"]:checked');
    const count = checkedBoxes.length;

    if (count === 0) {
        uploadTagsLabel.textContent = 'Select tags';
    } else if (count === 1) {
        const tagName = checkedBoxes[0].nextElementSibling.textContent;
        uploadTagsLabel.textContent = tagName;
    } else {
        uploadTagsLabel.textContent = `Selected (${count})`;
    }
}

function updateEditTagsLabel() {
    const editTagsContent = document.getElementById('edit-tags-content');
    const editTagsLabel = document.getElementById('edit-tags-label');

    if (!editTagsContent || !editTagsLabel) return;

    const checkedBoxes = editTagsContent.querySelectorAll('input[type="checkbox"]:checked');
    const count = checkedBoxes.length;

    if (count === 0) {
        editTagsLabel.textContent = 'Select tags';
    } else if (count === 1) {
        const tagName = checkedBoxes[0].nextElementSibling.textContent;
        editTagsLabel.textContent = tagName;
    } else {
        editTagsLabel.textContent = `Selected (${count})`;
    }
}

async function uploadPhoto(formData) {
    try {
        const response = await fetch('/upload', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`
            },
            body: formData
        });

        if (response.ok) {
            const photo = await response.json();
            document.getElementById('upload-form').reset();
            updateTagSelections();
            await loadPhotos();
            alert('Photo uploaded successfully');
            return photo;
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to upload photo'));
            return null;
        }
    } catch (error) {
        console.error('Error uploading photo:', error);
        alert('Connection error');
        return null;
    }
}

// Tags dropdown toggle
document.addEventListener('DOMContentLoaded', () => {
    // Filter tags dropdown
    const filterTagsHeader = document.getElementById('filter-tags-header');
    const filterTagsDropdown = filterTagsHeader?.closest('.tags-dropdown');

    if (filterTagsHeader && filterTagsDropdown) {
        filterTagsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            filterTagsDropdown.classList.toggle('open');

            // Position dropdown for fixed positioning
            if (filterTagsDropdown.classList.contains('open')) {
                const filterTagsContent = document.getElementById('filter-tags-content');
                const rect = filterTagsHeader.getBoundingClientRect();
                filterTagsContent.style.top = (rect.bottom + 4) + 'px';
                filterTagsContent.style.left = rect.left + 'px';
                filterTagsContent.style.width = rect.width + 'px';
            }
        });

        const filterTagsContent = document.getElementById('filter-tags-content');
        if (filterTagsContent) {
            filterTagsContent.addEventListener('change', (e) => {
                if (e.target.type === 'checkbox') {
                    updateFilterTagsLabel();
                    if (typeof loadPhotos === 'function') {
                        loadPhotos();
                    }
                }
            });
        }
    }

    // Exclude tags dropdown
    const excludeTagsHeader = document.getElementById('exclude-tags-header');
    const excludeTagsDropdown = excludeTagsHeader?.closest('.tags-dropdown');

    if (excludeTagsHeader && excludeTagsDropdown) {
        excludeTagsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            excludeTagsDropdown.classList.toggle('open');

            // Position dropdown for fixed positioning
            if (excludeTagsDropdown.classList.contains('open')) {
                const excludeTagsContent = document.getElementById('exclude-tags-content');
                const rect = excludeTagsHeader.getBoundingClientRect();
                excludeTagsContent.style.top = (rect.bottom + 4) + 'px';
                excludeTagsContent.style.left = rect.left + 'px';
                excludeTagsContent.style.width = rect.width + 'px';
            }
        });

        const excludeTagsContent = document.getElementById('exclude-tags-content');
        if (excludeTagsContent) {
            excludeTagsContent.addEventListener('change', (e) => {
                if (e.target.type === 'checkbox') {
                    updateExcludeTagsLabel();
                    if (typeof loadPhotos === 'function') {
                        loadPhotos();
                    }
                }
            });
        }
    }

    // Upload tags dropdown
    const uploadTagsHeader = document.getElementById('upload-tags-header');
    const uploadTagsDropdown = uploadTagsHeader?.closest('.tags-dropdown');

    if (uploadTagsHeader && uploadTagsDropdown) {
        uploadTagsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            uploadTagsDropdown.classList.toggle('open');

            // Position dropdown for fixed positioning
            if (uploadTagsDropdown.classList.contains('open')) {
                const uploadTagsContent = document.getElementById('upload-tags-content');
                const rect = uploadTagsHeader.getBoundingClientRect();
                uploadTagsContent.style.top = (rect.bottom + 4) + 'px';
                uploadTagsContent.style.left = rect.left + 'px';
                uploadTagsContent.style.width = rect.width + 'px';
            }
        });

        const uploadTagsContent = document.getElementById('upload-tags-content');
        if (uploadTagsContent) {
            uploadTagsContent.addEventListener('change', (e) => {
                if (e.target.type === 'checkbox') {
                    updateUploadTagsLabel();
                }
            });
        }
    }

    // Edit tags dropdown
    const editTagsHeader = document.getElementById('edit-tags-header');
    const editTagsDropdown = editTagsHeader?.closest('.tags-dropdown');

    if (editTagsHeader && editTagsDropdown) {
        editTagsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            editTagsDropdown.classList.toggle('open');

            // Position dropdown for fixed positioning
            if (editTagsDropdown.classList.contains('open')) {
                const editTagsContent = document.getElementById('edit-tags-content');
                const rect = editTagsHeader.getBoundingClientRect();
                editTagsContent.style.top = (rect.bottom + 4) + 'px';
                editTagsContent.style.left = rect.left + 'px';
                editTagsContent.style.width = rect.width + 'px';
            }
        });

        const editTagsContent = document.getElementById('edit-tags-content');
        if (editTagsContent) {
            editTagsContent.addEventListener('change', (e) => {
                if (e.target.type === 'checkbox') {
                    updateEditTagsLabel();
                }
            });
        }
    }

    // Close dropdowns when clicking outside
    document.addEventListener('click', (e) => {
        document.querySelectorAll('.tags-dropdown').forEach(dropdown => {
            if (!dropdown.contains(e.target)) {
                dropdown.classList.remove('open');
            }
        });
    });

    // Close dropdowns on scroll or resize (but not when scrolling inside dropdown)
    window.addEventListener('scroll', (e) => {
        // Don't close if scrolling inside a dropdown content
        if (e.target.classList && e.target.classList.contains('tags-dropdown-content')) {
            return;
        }
        document.querySelectorAll('.tags-dropdown.open').forEach(dropdown => {
            dropdown.classList.remove('open');
        });
    }, true);

    window.addEventListener('resize', () => {
        document.querySelectorAll('.tags-dropdown.open').forEach(dropdown => {
            dropdown.classList.remove('open');
        });
    });

    // Prevent scroll events from dropdown contents from propagating
    document.querySelectorAll('.tags-dropdown-content').forEach(content => {
        content.addEventListener('scroll', (e) => {
            e.stopPropagation();
        });
    });
});

// Upload form handler is now in modals.js