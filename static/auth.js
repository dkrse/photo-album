let authToken = localStorage.getItem('authToken');
let currentUser = null;

function showLogin() {
    document.getElementById('login-modal').style.display = 'block';
    const userDropdown = document.querySelector('.user-dropdown');
    if (userDropdown) userDropdown.style.display = 'none';
}

function hideLogin() {
    document.getElementById('login-modal').style.display = 'none';
}

function showUserMenu(username, isAdmin = false) {
    document.getElementById('username-display').textContent = username;
    const userDropdown = document.querySelector('.user-dropdown');
    if (userDropdown) userDropdown.style.display = 'block';

    const adminDropdown = document.getElementById('admin-dropdown');
    if (adminDropdown) {
        adminDropdown.style.display = isAdmin ? 'block' : 'none';
    }

    // Show content after successful authentication
    document.body.classList.add('authenticated');
}

async function login(username, password) {
    try {
        const response = await fetch('/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ username, password })
        });

        if (response.ok) {
            const data = await response.json();
            authToken = data.access_token;
            localStorage.setItem('authToken', authToken);
            
            await loadCurrentUser();
            hideLogin();
            return true;
        } else {
            const error = await response.json();
            alert('Login error: ' + (error.detail || 'Invalid credentials'));
            return false;
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Connection error');
        return false;
    }
}

async function loadCurrentUser() {
    if (!authToken) {
        showLogin();
        return;
    }

    try {
        const response = await fetch('/me', {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (response.ok) {
            currentUser = await response.json();
            
            if (currentUser) {
                showUserMenu(currentUser.username, currentUser.is_admin);
                loadCategories();
                loadTags();
                loadPhotos();
                
                if (currentUser.is_admin) {
                    loadAdminData();
                }
            }
        } else {
            logout();
        }
    } catch (error) {
        console.error('Error loading user:', error);
        logout();
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    showLogin();
    const adminDropdown = document.getElementById('admin-dropdown');
    if (adminDropdown) adminDropdown.style.display = 'none';
    document.getElementById('photos-grid').innerHTML = '';

    // Hide content after logout
    document.body.classList.remove('authenticated');
}

function getAuthHeaders() {
    return {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
    };
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    await login(username, password);
});

document.addEventListener('DOMContentLoaded', () => {
    loadCurrentUser();
});

window.onclick = function(event) {
    const loginModal = document.getElementById('login-modal');
    // Prevent closing login modal by clicking outside
    // User must log in to proceed
};