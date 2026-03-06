async function loadAdminData() {
    await Promise.all([
        loadUsers(),
        loadCategoriesAdmin(),
        loadTagsAdmin()
    ]);
}

async function loadUsers() {
    try {
        const response = await fetch('/users', {
            headers: getAuthHeaders()
        });

        if (response.ok) {
            const users = await response.json();
            const usersList = document.getElementById('users-list');
            usersList.innerHTML = '';

            // Sort users alphabetically by username (A-Z)
            users.sort((a, b) => a.username.localeCompare(b.username, 'sk'));

            users.forEach(user => {
                const userItem = document.createElement('div');
                userItem.className = 'user-item';
                userItem.innerHTML = `
                    <div class="item-info">
                        <div class="item-name">${user.username}</div>
                        <div class="item-details">${user.email} ${user.is_admin ? '(Admin)' : ''}</div>
                    </div>
                    <div class="item-actions">
                        <button class="btn btn-primary btn-small" onclick="editUser('${user.id}', '${user.username}', '${user.email}', ${user.is_admin})">Edit</button>
                        <button class="btn btn-secondary btn-small" onclick="manageUserTags('${user.id}', '${user.username}')">Tags</button>
                        <button class="btn btn-danger btn-small" onclick="deleteUser('${user.id}')">Delete</button>
                    </div>
                `;
                usersList.appendChild(userItem);
            });
        }
    } catch (error) {
        console.error('Error loading users:', error);
    }
}

async function loadCategoriesAdmin() {
    try {
        const response = await fetch('/categories');

        if (response.ok) {
            const categories = await response.json();
            const categoriesList = document.getElementById('categories-list');
            categoriesList.innerHTML = '';

            // Sort categories alphabetically by name (A-Z)
            categories.sort((a, b) => a.name.localeCompare(b.name, 'sk'));

            categories.forEach(category => {
                const categoryItem = document.createElement('div');
                categoryItem.className = 'category-item';
                categoryItem.innerHTML = `
                    <div class="item-info">
                        <div class="item-name">${category.name}</div>
                        <div class="item-details">${category.description || 'No description'}</div>
                    </div>
                    <div class="item-actions">
                        <button class="btn btn-primary btn-small" onclick="editCategory('${category.id}', '${escapeHtml(category.name)}', '${escapeHtml(category.description || '')}')">Edit</button>
                        <button class="btn btn-danger btn-small" onclick="deleteCategory('${category.id}')">Delete</button>
                    </div>
                `;
                categoriesList.appendChild(categoryItem);
            });
        }
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

async function loadTagsAdmin() {
    try {
        const response = await fetch('/tags', {
            headers: getAuthHeaders()
        });

        if (response.ok) {
            const tags = await response.json();
            const tagsList = document.getElementById('tags-list');
            tagsList.innerHTML = '';

            // Sort tags alphabetically by name (A-Z)
            tags.sort((a, b) => a.name.localeCompare(b.name, 'sk'));

            tags.forEach(tag => {
                const tagItem = document.createElement('div');
                tagItem.className = 'tag-item';
                tagItem.innerHTML = `
                    <div class="item-info">
                        <div class="item-name">${tag.name} ${tag.restricted ? '(Restricted)' : ''}</div>
                        <div class="item-details">${tag.description || 'No description'}</div>
                    </div>
                    <div class="item-actions">
                        <button class="btn btn-primary btn-small" onclick="editTag('${tag.id}', '${escapeHtml(tag.name)}', '${escapeHtml(tag.description || '')}', ${tag.restricted})">Edit</button>
                        <button class="btn btn-danger btn-small" onclick="deleteTag('${tag.id}')">Delete</button>
                    </div>
                `;
                tagsList.appendChild(tagItem);
            });
        }
    } catch (error) {
        console.error('Error loading tags:', error);
    }
}

async function createUser(userData) {
    console.log('Creating user with data:', userData);
    try {
        const headers = getAuthHeaders();
        console.log('Using headers:', headers);
        
        const response = await fetch('/register', {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(userData)
        });
        
        console.log('Response status:', response.status);
        
        if (response.ok) {
            await loadUsers();
            document.getElementById('create-user-form').reset();
            alert('User created successfully');
        } else {
            const error = await response.json();
            console.log('Error response:', error);
            alert('Error: ' + (error.detail || 'Failed to create user'));
        }
    } catch (error) {
        console.error('Error creating user:', error);
        alert('Connection error');
    }
}

async function createCategory(categoryData) {
    try {
        const response = await fetch('/categories', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(categoryData)
        });
        
        if (response.ok) {
            await loadCategoriesAdmin();
            await loadCategories();
            document.getElementById('create-category-form').reset();
            alert('Category created successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to create category'));
        }
    } catch (error) {
        console.error('Error creating category:', error);
        alert('Connection error');
    }
}

async function createTag(tagData) {
    try {
        const response = await fetch('/tags', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(tagData)
        });
        
        if (response.ok) {
            await loadTagsAdmin();
            await loadTags();
            document.getElementById('create-tag-form').reset();
            alert('Tag created successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to create tag'));
        }
    } catch (error) {
        console.error('Error creating tag:', error);
        alert('Connection error');
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function editUser(userId, username, email, isAdmin) {
    document.getElementById('edit-user-id').value = userId;
    document.getElementById('edit-user-username').value = username;
    document.getElementById('edit-user-email').value = email;
    document.getElementById('edit-user-admin').checked = isAdmin;

    showModal('edit-user-modal');
}

function editCategory(categoryId, name, description) {
    document.getElementById('edit-category-id').value = categoryId;
    document.getElementById('edit-category-name').value = name;
    document.getElementById('edit-category-description').value = description;

    showModal('edit-category-modal');
}

function editTag(tagId, name, description, restricted) {
    document.getElementById('edit-tag-id').value = tagId;
    document.getElementById('edit-tag-name').value = name;
    document.getElementById('edit-tag-description').value = description;
    document.getElementById('edit-tag-restricted').checked = restricted;

    showModal('edit-tag-modal');
}

async function updateUser(userId, userData) {
    try {
        const response = await fetch(`/users/${userId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(userData)
        });

        if (response.ok) {
            await loadUsers();
            closeModal('edit-user-modal');
            alert('User updated successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to update user'));
        }
    } catch (error) {
        console.error('Error updating user:', error);
        alert('Connection error');
    }
}

async function updateCategory(categoryId, categoryData) {
    try {
        const response = await fetch(`/categories/${categoryId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(categoryData)
        });

        if (response.ok) {
            await loadCategoriesAdmin();
            await loadCategories();
            closeModal('edit-category-modal');
            alert('Category updated successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to update category'));
        }
    } catch (error) {
        console.error('Error updating category:', error);
        alert('Connection error');
    }
}

async function updateTag(tagId, tagData) {
    try {
        const response = await fetch(`/tags/${tagId}`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify(tagData)
        });

        if (response.ok) {
            await loadTagsAdmin();
            await loadTags();
            closeModal('edit-tag-modal');
            alert('Tag updated successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to update tag'));
        }
    } catch (error) {
        console.error('Error updating tag:', error);
        alert('Connection error');
    }
}

function manageUserTags(userId, username) {
    document.getElementById('user-tags-id').value = userId;
    document.getElementById('user-tags-username').textContent = username;
    
    loadUserTags(userId);
    showModal('user-tags-modal');
}

async function loadUserTags(userId) {
    console.log('Loading tags for user:', userId);
    try {
        const headers = getAuthHeaders();
        console.log('Using headers for load user tags:', headers);
        
        const response = await fetch(`/users/${userId}/tags`, {
            headers: headers
        });
        
        console.log('Load user tags response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            const userTags = data.user_tags || [];
            const allTags = data.all_tags || [];

            // Sort all tags alphabetically (A-Z)
            allTags.sort((a, b) => a.name.localeCompare(b.name, 'sk'));

            // Load checkboxes
            const container = document.getElementById('available-tags-list');
            container.innerHTML = '';

            allTags.forEach(tag => {
                const isAssigned = userTags.some(userTag => userTag.id === tag.id);
                const tagItem = document.createElement('div');
                tagItem.className = 'tag-checkbox';
                tagItem.innerHTML = `
                    <input type="checkbox" id="user-tag-${tag.id}" value="${tag.id}" ${isAssigned ? 'checked' : ''}>
                    <label for="user-tag-${tag.id}">${tag.name} ${tag.description ? `(${tag.description})` : ''}</label>
                `;
                container.appendChild(tagItem);
            });

            // Load dropdown for quick add
            const tagSelect = document.getElementById('tag-to-add');
            tagSelect.innerHTML = '<option value="">Select tag to add</option>';
            allTags.forEach(tag => {
                const isAssigned = userTags.some(userTag => userTag.id === tag.id);
                if (!isAssigned) {
                    const option = document.createElement('option');
                    option.value = tag.id;
                    option.textContent = tag.name;
                    tagSelect.appendChild(option);
                }
            });

            // Load current tags
            displayCurrentUserTags(userTags);
        } else {
            console.error('Error loading user tags');
        }
    } catch (error) {
        console.error('Error loading user tags:', error);
    }
}

function displayCurrentUserTags(userTags) {
    const container = document.getElementById('current-user-tags');
    container.innerHTML = '';

    // Sort user tags alphabetically (A-Z)
    userTags.sort((a, b) => a.name.localeCompare(b.name, 'sk'));

    userTags.forEach(tag => {
        const tagItem = document.createElement('div');
        tagItem.className = 'current-tag-item';
        tagItem.innerHTML = `
            <span class="current-tag-name">${tag.name}</span>
            <button class="btn btn-danger btn-small" onclick="removeSingleTag('${tag.id}')">Remove</button>
        `;
        container.appendChild(tagItem);
    });
}

async function addSingleTag() {
    const userId = document.getElementById('user-tags-id').value;
    const tagSelect = document.getElementById('tag-to-add');
    const tagId = tagSelect.value;
    
    console.log('Adding tag:', tagId, 'to user:', userId);
    
    if (!tagId) {
        alert('Select a tag to add');
        return;
    }
    
    try {
        const headers = getAuthHeaders();
        console.log('Using headers for add tag:', headers);
        
        const response = await fetch(`/users/${userId}/tags/${tagId}`, {
            method: 'POST',
            headers: headers
        });
        
        console.log('Add tag response status:', response.status);
        
        if (response.ok) {
            // Reload the tags
            await loadUserTags(userId);
            alert('Tag added successfully');
        } else {
            const error = await response.json();
            console.log('Add tag error response:', error);
            alert('Error: ' + (error.detail || 'Failed to add tag'));
        }
    } catch (error) {
        console.error('Error adding tag:', error);
        alert('Connection error');
    }
}

async function removeSingleTag(tagId) {
    const userId = document.getElementById('user-tags-id').value;
    
    console.log('Removing tag:', tagId, 'from user:', userId);
    
    if (!confirm('Are you sure you want to remove this tag?')) return;
    
    try {
        const headers = getAuthHeaders();
        console.log('Using headers for remove tag:', headers);
        
        const response = await fetch(`/users/${userId}/tags/${tagId}`, {
            method: 'DELETE',
            headers: headers
        });
        
        console.log('Remove tag response status:', response.status);
        
        if (response.ok) {
            // Reload the tags
            await loadUserTags(userId);
            alert('Tag removed successfully');
        } else {
            const error = await response.json();
            console.log('Remove tag error response:', error);
            alert('Error: ' + (error.detail || 'Failed to remove tag'));
        }
    } catch (error) {
        console.error('Error removing tag:', error);
        alert('Connection error');
    }
}

async function saveUserTags() {
    const userId = document.getElementById('user-tags-id').value;
    const selectedTags = [];
    
    document.querySelectorAll('#available-tags-list input[type="checkbox"]:checked').forEach(checkbox => {
        selectedTags.push(checkbox.value);
    });
    
    try {
        const response = await fetch(`/users/${userId}/tags`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify(selectedTags)
        });
        
        if (response.ok) {
            closeModal('user-tags-modal');
            alert('User tags updated successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to update tags'));
        }
    } catch (error) {
        console.error('Error saving user tags:', error);
        alert('Connection error');
    }
}

async function deleteUser(userId) {
    if (!confirm('Are you sure you want to delete this user?')) return;

    try {
        const response = await fetch(`/users/${userId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });

        if (response.ok) {
            await loadUsers();
            alert('User deleted successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to delete user'));
        }
    } catch (error) {
        console.error('Error deleting user:', error);
        alert('Connection error');
    }
}

async function deleteCategory(categoryId) {
    if (!confirm('Are you sure you want to delete this category?')) return;

    try {
        const response = await fetch(`/categories/${categoryId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });

        if (response.ok) {
            await loadCategoriesAdmin();
            await loadCategories();
            alert('Category deleted successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to delete category'));
        }
    } catch (error) {
        console.error('Error deleting category:', error);
        alert('Connection error');
    }
}

async function deleteTag(tagId) {
    if (!confirm('Are you sure you want to delete this tag?')) return;

    try {
        const response = await fetch(`/tags/${tagId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });

        if (response.ok) {
            await loadTagsAdmin();
            await loadTags();
            alert('Tag deleted successfully');
        } else {
            const error = await response.json();
            alert('Error: ' + (error.detail || 'Failed to delete tag'));
        }
    } catch (error) {
        console.error('Error deleting tag:', error);
        alert('Connection error');
    }
}

document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
        
        e.target.classList.add('active');
        document.getElementById(e.target.dataset.tab + '-tab').style.display = 'block';
    });
});

// Form handlers are now in modals.js