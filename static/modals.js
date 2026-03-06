function showModal(modalId) {
    document.getElementById(modalId).style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
}

// Navigation menu handlers are now in ui-controls.js

// Close modals when clicking X or outside
document.querySelectorAll('.close').forEach(closeBtn => {
    closeBtn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal');
        if (modal) {
            modal.style.display = 'none';
        }
    });
});

window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal') && e.target.id !== 'login-modal') {
        e.target.style.display = 'none';
    }
});

// Multi-upload: Selected files management
let selectedFiles = [];

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

function updateSelectedFilesList() {
    const container = document.getElementById('selected-files-list');
    container.innerHTML = '';

    if (selectedFiles.length === 0) {
        return;
    }

    selectedFiles.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'selected-file-item';
        fileItem.innerHTML =
            '<div class="selected-file-info">' +
                '<div class="selected-file-icon">🖼️</div>' +
                '<div class="selected-file-details">' +
                    '<div class="selected-file-name">' + file.name + '</div>' +
                    '<div class="selected-file-size">' + formatFileSize(file.size) + '</div>' +
                '</div>' +
            '</div>' +
            '<button type="button" class="selected-file-remove" data-index="' + index + '">✕</button>';

        container.appendChild(fileItem);
    });

    // Add remove listeners
    document.querySelectorAll('.selected-file-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.getAttribute('data-index'));
            selectedFiles.splice(index, 1);
            updateSelectedFilesList();
            updateFileInput();
        });
    });
}

function updateFileInput() {
    const fileInput = document.getElementById('photo-file');
    const dataTransfer = new DataTransfer();
    selectedFiles.forEach(file => {
        dataTransfer.items.add(file);
    });
    fileInput.files = dataTransfer.files;
}

// Handle file selection
document.getElementById('photo-file').addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (files.length > 0) {
        selectedFiles = files;
        updateSelectedFilesList();
    }
});

// Drag and drop functionality
const uploadArea = document.getElementById('upload-area');

uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});

uploadArea.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');

    const files = Array.from(e.dataTransfer.files).filter(file =>
        file.type.startsWith('image/')
    );

    if (files.length > 0) {
        selectedFiles = files;
        updateSelectedFilesList();
        updateFileInput();
    }
});

// Override upload form submit to handle multiple files
document.getElementById('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    if (selectedFiles.length === 0) {
        alert('Select at least one file');
        return;
    }

    // Get common metadata
    const description = document.getElementById('photo-description').value;
    const categoryId = document.getElementById('photo-category').value;

    const selectedTags = [];
    document.querySelectorAll('#upload-tags-content input[type="checkbox"]:checked').forEach(checkbox => {
        selectedTags.push(checkbox.value);
    });
    const tagIds = selectedTags.join(',');

    const customDateTime = document.getElementById('custom-datetime').value;
    let isoDateTime = '';
    if (customDateTime) {
        const dateParts = customDateTime.split(' ');
        const datePart = dateParts[0];
        const timePart = dateParts[1];
        const dateComponents = datePart.split('.');
        const day = dateComponents[0];
        const month = dateComponents[1];
        const year = dateComponents[2];
        isoDateTime = year + '-' + month.padStart(2, '0') + '-' + day.padStart(2, '0') + 'T' + timePart;
    }

    // Disable submit button
    const submitBtn = document.getElementById('upload-submit-btn');
    submitBtn.disabled = true;
    const totalFiles = selectedFiles.length;
    submitBtn.textContent = 'Uploading 0/' + totalFiles + '...';

    // Update header with total count
    const headerSpan = document.getElementById('upload-progress-header');
    if (headerSpan) {
        headerSpan.textContent = '(0/' + totalFiles + ')';
    }

    // Show progress container
    const progressContainer = document.getElementById('upload-progress-container');
    progressContainer.innerHTML = '';

    let successCount = 0;
    let failCount = 0;

    // Upload files sequentially
    for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const currentNumber = i + 1;

        // Update button text with current progress
        submitBtn.textContent = 'Uploading ' + currentNumber + '/' + totalFiles + '...';

        // Update header
        if (headerSpan) {
            headerSpan.textContent = '(' + currentNumber + '/' + totalFiles + ')';
        }

        // Create progress item
        const progressItem = document.createElement('div');
        progressItem.className = 'upload-progress-item';
        progressItem.id = 'progress-' + i;
        progressItem.innerHTML =
            '<div class="upload-progress-header">' +
                '<div class="upload-progress-filename">' + file.name + '</div>' +
                '<div class="upload-progress-status uploading">Uploading...</div>' +
            '</div>' +
            '<div class="upload-progress-bar">' +
                '<div class="upload-progress-fill" style="width: 0%"></div>' +
            '</div>';
        progressContainer.appendChild(progressItem);

        // Create FormData for this file
        const formData = new FormData();
        formData.append('file', file);

        // Use filename (without extension) as title
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
        formData.append('title', nameWithoutExt);
        formData.append('description', description);
        formData.append('category_id', categoryId);
        formData.append('tag_ids', tagIds);
        if (isoDateTime) {
            formData.append('custom_datetime', isoDateTime);
        }

        // Update progress to 50% (uploading)
        const fillBar = progressItem.querySelector('.upload-progress-fill');
        fillBar.style.width = '50%';

        try {
            const response = await fetch('/upload', {
                method: 'POST',
                headers: {
                    'Authorization': 'Bearer ' + authToken
                },
                body: formData
            });

            if (response.ok) {
                successCount++;
                progressItem.querySelector('.upload-progress-status').textContent = 'Success';
                progressItem.querySelector('.upload-progress-status').className = 'upload-progress-status success';
                fillBar.style.width = '100%';
                fillBar.classList.add('success');
            } else {
                failCount++;
                const error = await response.json();
                progressItem.querySelector('.upload-progress-status').textContent = 'Error: ' + (error.detail || 'Failed to upload');
                progressItem.querySelector('.upload-progress-status').className = 'upload-progress-status error';
                fillBar.classList.add('error');
            }
        } catch (error) {
            failCount++;
            progressItem.querySelector('.upload-progress-status').textContent = 'Connection error';
            progressItem.querySelector('.upload-progress-status').className = 'upload-progress-status error';
            fillBar.classList.add('error');
        }
    }

    // Update button and header with final status
    if (failCount === 0) {
        submitBtn.textContent = 'Done! ' + successCount + '/' + totalFiles;
        if (headerSpan) {
            headerSpan.textContent = '(Completed: ' + successCount + '/' + totalFiles + ')';
        }
    } else {
        submitBtn.textContent = 'Completed: ' + successCount + '/' + totalFiles + ' (Errors: ' + failCount + ')';
        if (headerSpan) {
            headerSpan.textContent = '(' + successCount + '/' + totalFiles + ', Errors: ' + failCount + ')';
        }
    }

    // Reload photos
    if (typeof loadPhotos !== 'undefined') {
        await loadPhotos();
    }

    // Show summary
    if (failCount === 0) {
        alert('All photos (' + successCount + ') uploaded successfully!');
        closeModal('upload-modal');
        // Reset form
        document.getElementById('upload-form').reset();
        selectedFiles = [];
        updateSelectedFilesList();
        progressContainer.innerHTML = '';
        updateTagSelections();
        // Reset button and header
        submitBtn.disabled = false;
        submitBtn.textContent = 'Upload';
        if (headerSpan) {
            headerSpan.textContent = '';
        }
    } else {
        alert('Uploaded: ' + successCount + ', Errors: ' + failCount);
        // Re-enable button for retry
        submitBtn.disabled = false;
        submitBtn.textContent = 'Upload';
    }
});

// Override admin forms to close modals after success
document.getElementById('create-user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const userData = {
        username: document.getElementById('new-username').value,
        email: document.getElementById('new-email').value,
        password: document.getElementById('new-password').value,
        is_admin: document.getElementById('is-admin').checked
    };
    
    await createUser(userData);
});

// Edit user form handler
document.getElementById('edit-user-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const userId = document.getElementById('edit-user-id').value;
    const userData = {
        username: document.getElementById('edit-user-username').value,
        email: document.getElementById('edit-user-email').value,
        is_admin: document.getElementById('edit-user-admin').checked
    };
    
    await updateUser(userId, userData);
});

document.getElementById('create-category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const categoryData = {
        name: document.getElementById('category-name').value,
        description: document.getElementById('category-description').value
    };
    
    await createCategory(categoryData);
});

document.getElementById('create-tag-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tagData = {
        name: document.getElementById('tag-name').value,
        description: document.getElementById('tag-description').value,
        restricted: document.getElementById('tag-restricted').checked
    };

    await createTag(tagData);
});

// Edit category form handler
document.getElementById('edit-category-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const categoryId = document.getElementById('edit-category-id').value;
    const categoryData = {
        name: document.getElementById('edit-category-name').value,
        description: document.getElementById('edit-category-description').value
    };

    await updateCategory(categoryId, categoryData);
});

// Edit tag form handler
document.getElementById('edit-tag-form').addEventListener('submit', async (e) => {
    e.preventDefault();

    const tagId = document.getElementById('edit-tag-id').value;
    const tagData = {
        name: document.getElementById('edit-tag-name').value,
        description: document.getElementById('edit-tag-description').value,
        restricted: document.getElementById('edit-tag-restricted').checked
    };

    await updateTag(tagId, tagData);
});