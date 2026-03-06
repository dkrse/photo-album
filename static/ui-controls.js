// UI Controls for dropdown menus and navigation

let searchVisible = true;
let showDescriptions = true;

// Dropdown functionality
function initDropdowns() {
    const dropdowns = document.querySelectorAll('.nav-dropdown');

    dropdowns.forEach(dropdown => {
        const toggle = dropdown.querySelector('.dropdown-toggle');
        const menu = dropdown.querySelector('.dropdown-menu');

        if (toggle && menu) {
            toggle.addEventListener('click', (e) => {
                e.stopPropagation();

                // Close other dropdowns
                dropdowns.forEach(d => {
                    if (d !== dropdown) {
                        d.classList.remove('active');
                    }
                });

                // Toggle current dropdown
                dropdown.classList.toggle('active');
            });
        }
    });

    // Close dropdowns when clicking outside
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.nav-dropdown')) {
            dropdowns.forEach(dropdown => {
                dropdown.classList.remove('active');
            });
        }
    });

    // Handle dropdown items
    document.querySelectorAll('.dropdown-item[data-action]').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const action = item.getAttribute('data-action');

            switch(action) {
                case 'users':
                    showModal('users-modal');
                    loadUsers();
                    break;
                case 'categories':
                    showModal('categories-modal');
                    loadCategoriesAdmin();
                    break;
                case 'tags':
                    showModal('tags-modal');
                    loadTagsAdmin();
                    break;
                case 'system-settings':
                    showModal('system-settings-modal');
                    loadSystemSettings();
                    break;
            }

            // Close dropdown
            item.closest('.nav-dropdown').classList.remove('active');
        });
    });
}

// Upload button handler
function initUploadButton() {
    const uploadBtn = document.getElementById('upload-btn');
    if (uploadBtn) {
        uploadBtn.addEventListener('click', () => {
            showModal('upload-modal');
        });
    }
}

// User menu handlers
function initUserMenu() {
    const displaySettingsBtn = document.getElementById('display-settings-menu-item');
    const changePasswordBtn = document.getElementById('change-password-menu-item');
    const logoutBtn = document.getElementById('logout-menu-item');

    if (displaySettingsBtn) {
        displaySettingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            loadUserSettings();
            showModal('display-settings-modal');
            document.querySelector('.user-dropdown').classList.remove('active');
        });
    }

    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', (e) => {
            e.preventDefault();
            showModal('change-password-modal');
            document.querySelector('.user-dropdown').classList.remove('active');
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            logout();
        });
    }
}

// Load user settings into modal
async function loadUserSettings() {
    const savedPerPage = localStorage.getItem('photosPerPage') || '24';
    document.getElementById('photos-per-page').value = savedPerPage;

    const savedDescriptions = localStorage.getItem('showDescriptions');
    const descriptionsValue = savedDescriptions !== null ? savedDescriptions === 'true' : true;
    document.getElementById('show-descriptions-setting').checked = descriptionsValue;

    const savedSearch = localStorage.getItem('searchVisible');
    const searchValue = savedSearch !== null ? savedSearch === 'true' : true;
    document.getElementById('show-search-setting').checked = searchValue;

    // Load excluded tags from backend
    await loadExcludedTagsSettings();
}

// Checkbox handlers
function handleSearchCheckbox() {
    const checkbox = document.getElementById('search-toggle-checkbox');
    const searchSection = document.getElementById('search-section');

    searchVisible = checkbox.checked;

    if (searchVisible) {
        searchSection.classList.remove('hidden');
    } else {
        searchSection.classList.add('hidden');
    }

    localStorage.setItem('searchVisible', searchVisible);
}

function handleDescriptionCheckbox() {
    const checkbox = document.getElementById('description-toggle-checkbox');
    const photoCards = document.querySelectorAll('.photo-card');

    showDescriptions = checkbox.checked;

    photoCards.forEach(card => {
        if (showDescriptions) {
            card.classList.remove('compact');
        } else {
            card.classList.add('compact');
        }
    });

    localStorage.setItem('showDescriptions', showDescriptions);
}

// Password change functionality
async function changePassword(currentPassword, newPassword) {
    try {
        const response = await fetch('/change-password', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
                current_password: currentPassword,
                new_password: newPassword
            })
        });

        if (response.ok) {
            alert('Password changed successfully');
            document.getElementById('change-password-form').reset();
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to change password'));
        }
    } catch (error) {
        console.error('Error changing password:', error);
        alert('Connection error');
    }
}

// Initialize UI controls
document.addEventListener('DOMContentLoaded', () => {
    initDropdowns();
    initUploadButton();
    initUserMenu();

    // Load saved preferences
    const savedSearchVisible = localStorage.getItem('searchVisible');
    if (savedSearchVisible !== null) {
        searchVisible = savedSearchVisible === 'true';
        const checkbox = document.getElementById('search-toggle-checkbox');
        if (checkbox) {
            checkbox.checked = searchVisible;
            const searchSection = document.getElementById('search-section');
            if (!searchVisible) {
                searchSection.classList.add('hidden');
            }
        }
    }

    const savedShowDescriptions = localStorage.getItem('showDescriptions');
    if (savedShowDescriptions !== null) {
        showDescriptions = savedShowDescriptions === 'true';
        const checkbox = document.getElementById('description-toggle-checkbox');
        if (checkbox) {
            checkbox.checked = showDescriptions;
        }
    }

    // Event listeners for checkboxes
    const searchCheckbox = document.getElementById('search-toggle-checkbox');
    const descCheckbox = document.getElementById('description-toggle-checkbox');

    if (searchCheckbox) {
        searchCheckbox.addEventListener('change', handleSearchCheckbox);
    }

    if (descCheckbox) {
        descCheckbox.addEventListener('change', handleDescriptionCheckbox);
    }

    // Password change form handler
    const changePasswordForm = document.getElementById('change-password-form');
    if (changePasswordForm) {
        changePasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const currentPassword = document.getElementById('current-password').value;
            const newPassword = document.getElementById('new-password').value;
            const confirmPassword = document.getElementById('confirm-password').value;

            if (newPassword !== confirmPassword) {
                alert('New password and confirmation do not match');
                return;
            }

            if (newPassword.length < 4) {
                alert('New password must be at least 4 characters');
                return;
            }

            await changePassword(currentPassword, newPassword);
            closeModal('change-password-modal');
            changePasswordForm.reset();
        });
    }

    // System settings form handler
    const systemSettingsForm = document.getElementById('system-settings-form');
    if (systemSettingsForm) {
        systemSettingsForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const tileServerUrl = document.getElementById('map-tile-server').value;
            await saveSystemSettings(tileServerUrl);
        });
    }
});

// Update photo display when view changes
function updatePhotoCards() {
    const photoCards = document.querySelectorAll('.photo-card');
    photoCards.forEach(card => {
        if (showDescriptions) {
            card.classList.remove('compact');
        } else {
            card.classList.add('compact');
        }
    });
}

// System Settings
async function loadSystemSettings() {
    try {
        const response = await fetch('/settings/map_tile_server', {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            const data = await response.json();
            document.getElementById('map-tile-server').value = data.value || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
        }
    } catch (error) {
        console.error('Error loading system settings:', error);
    }
}

async function saveSystemSettings(tileServerUrl) {
    try {
        const response = await fetch('/settings/map_tile_server?value=' + encodeURIComponent(tileServerUrl), {
            method: 'PUT',
            headers: getAuthHeaders()
        });
        if (response.ok) {
            alert('Settings saved successfully');
            closeModal('system-settings-modal');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to save settings'));
        }
    } catch (error) {
        console.error('Error saving system settings:', error);
        alert('Connection error');
    }
}

// System settings form handler (initialized in DOMContentLoaded listener below)