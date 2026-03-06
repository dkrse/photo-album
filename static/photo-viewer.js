// Photo Viewer - ES5 compatible version
function PhotoViewer() {
    this.currentPhoto = null;
    this.currentZoom = 1;
    this.minZoom = 0.1;
    this.maxZoom = 5;
    this.zoomStep = 0.2;
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.imageOffset = { x: 0, y: 0 };
    this.detailsVisible = false;

    this.initEventListeners();
}

PhotoViewer.prototype.initEventListeners = function() {
    var self = this;

    // Zoom controls
    document.getElementById('zoom-in-btn').addEventListener('click', function() { self.zoomIn(); });
    document.getElementById('zoom-out-btn').addEventListener('click', function() { self.zoomOut(); });
    document.getElementById('fit-window-btn').addEventListener('click', function() { self.fitToWindow(); });
    document.getElementById('original-size-btn').addEventListener('click', function() { self.originalSize(); });
    document.getElementById('toggle-details-btn').addEventListener('click', function() { self.toggleDetails(); });

    // Navigation buttons
    var prevPhotoBtn = document.getElementById('prev-photo-btn');
    var nextPhotoBtn = document.getElementById('next-photo-btn');

    if (prevPhotoBtn && nextPhotoBtn) {
        prevPhotoBtn.addEventListener('click', function() { self.navigatePhotos(-1); });
        nextPhotoBtn.addEventListener('click', function() { self.navigatePhotos(1); });
    }

    // Image dragging
    var image = document.getElementById('modal-image');
    var container = document.querySelector('.photo-container');

    image.addEventListener('mousedown', function(e) { self.startDrag(e); });
    document.addEventListener('mousemove', function(e) { self.drag(e); });
    document.addEventListener('mouseup', function() { self.endDrag(); });

    // Mouse wheel zoom
    container.addEventListener('wheel', function(e) { self.handleWheel(e); });

    // Touch events for mobile
    image.addEventListener('touchstart', function(e) { self.startDrag(e.touches[0]); });
    document.addEventListener('touchmove', function(e) { self.drag(e.touches[0]); });
    document.addEventListener('touchend', function() { self.endDrag(); });

    // Keyboard shortcuts
    document.addEventListener('keydown', function(e) { self.handleKeyboard(e); });

    // Close modal
    document.querySelector('.photo-viewer-close').addEventListener('click', function() {
        self.closeViewer();
    });

    // Image load event
    image.addEventListener('load', function() { self.onImageLoad(); });
};

PhotoViewer.prototype.showPhoto = function(photo) {
    this.currentPhoto = photo;
    var modal = document.getElementById('photo-modal');
    var image = document.getElementById('modal-image');

    // Set image source - load original full-size photo
    image.src = '/photos/original/' + photo.file_hash + photo.file_extension;
    image.alt = photo.title;

    // Update details
    this.updateDetails(photo);

    // Show modal
    modal.style.display = 'block';

    // Reset state
    this.currentZoom = 1;
    this.imageOffset = { x: 0, y: 0 };

    // Focus for keyboard events
    modal.focus();

    // Update navigation button states
    this.updateNavigationButtons();
};

PhotoViewer.prototype.updateDetails = function(photo) {
    var modalTitle = document.getElementById('modal-title');
    var modalDescription = document.getElementById('modal-description');
    var modalInfo = document.getElementById('modal-info');

    modalTitle.textContent = photo.title;
    modalDescription.textContent = photo.description || 'No description';

    var displayDate = photo.exif_datetime || photo.custom_datetime || photo.uploaded_at;
    var formattedDate = new Date(displayDate).toLocaleString('en-GB');
    var categoryName = photo.category ? photo.category.name : 'No category';

    modalInfo.innerHTML =
        '<div><strong>Category:</strong> ' + categoryName + '</div>' +
        '<div><strong>Date:</strong> ' + formattedDate + '</div>' +
        '<div><strong>Resolution:</strong> ' + photo.width + ' × ' + photo.height + '</div>' +
        '<div><strong>Size:</strong> ' + this.formatFileSize(photo.file_size) + '</div>';
};

PhotoViewer.prototype.onImageLoad = function() {
    this.fitToWindow();
};

PhotoViewer.prototype.zoomIn = function() {
    this.setZoom(this.currentZoom + this.zoomStep);
};

PhotoViewer.prototype.zoomOut = function() {
    this.setZoom(this.currentZoom - this.zoomStep);
};

PhotoViewer.prototype.setZoom = function(zoom) {
    this.currentZoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    this.updateImageTransform();
};

PhotoViewer.prototype.fitToWindow = function() {
    var image = document.getElementById('modal-image');
    var container = document.querySelector('.photo-container');

    if (!image.naturalWidth || !image.naturalHeight) return;

    var containerRect = container.getBoundingClientRect();
    var padding = 40; // Padding from edges

    var availableWidth = containerRect.width - padding;
    var availableHeight = containerRect.height - padding;

    var scaleX = availableWidth / image.naturalWidth;
    var scaleY = availableHeight / image.naturalHeight;

    this.currentZoom = Math.min(scaleX, scaleY);
    this.imageOffset = { x: 0, y: 0 };
    this.updateImageTransform();
};

PhotoViewer.prototype.originalSize = function() {
    this.currentZoom = 1;
    this.imageOffset = { x: 0, y: 0 };
    this.updateImageTransform();
};

PhotoViewer.prototype.updateImageTransform = function() {
    var image = document.getElementById('modal-image');
    if (image) {
        var transform = 'translate(' + this.imageOffset.x + 'px, ' + this.imageOffset.y + 'px) scale(' + this.currentZoom + ')';
        image.style.transform = transform;
    }
};

PhotoViewer.prototype.startDrag = function(e) {
    e.preventDefault();
    this.isDragging = true;
    this.dragStart = {
        x: e.clientX - this.imageOffset.x,
        y: e.clientY - this.imageOffset.y
    };

    var container = document.querySelector('.photo-container');
    container.classList.add('dragging');
};

PhotoViewer.prototype.drag = function(e) {
    if (!this.isDragging) return;

    e.preventDefault();
    this.imageOffset = {
        x: e.clientX - this.dragStart.x,
        y: e.clientY - this.dragStart.y
    };

    this.updateImageTransform();
};

PhotoViewer.prototype.endDrag = function() {
    this.isDragging = false;
    var container = document.querySelector('.photo-container');
    container.classList.remove('dragging');
};

PhotoViewer.prototype.handleWheel = function(e) {
    e.preventDefault();

    var delta = e.deltaY > 0 ? -this.zoomStep : this.zoomStep;
    this.setZoom(this.currentZoom + delta);
};

PhotoViewer.prototype.handleKeyboard = function(e) {
    var modal = document.getElementById('photo-modal');
    if (modal.style.display !== 'block') return;

    switch(e.key) {
        case 'Escape':
            this.closeViewer();
            break;
        case '+':
        case '=':
            this.zoomIn();
            break;
        case '-':
            this.zoomOut();
            break;
        case '0':
            this.fitToWindow();
            break;
        case '1':
            this.originalSize();
            break;
        case 'i':
        case 'I':
            this.toggleDetails();
            break;
        case 'PageUp':
            e.preventDefault();
            this.navigatePhotos(-1); // Previous photo
            break;
        case 'PageDown':
            e.preventDefault();
            this.navigatePhotos(1); // Next photo
            break;
        case 'ArrowLeft':
        case 'ArrowRight':
        case 'ArrowUp':
        case 'ArrowDown':
            this.handleArrowKeys(e);
            break;
    }
};

PhotoViewer.prototype.handleArrowKeys = function(e) {
    e.preventDefault();

    // Arrow keys are now only for panning
    var moveStep = 50;

    switch(e.key) {
        case 'ArrowLeft':
            this.imageOffset.x += moveStep;
            break;
        case 'ArrowRight':
            this.imageOffset.x -= moveStep;
            break;
        case 'ArrowUp':
            this.imageOffset.y += moveStep;
            break;
        case 'ArrowDown':
            this.imageOffset.y -= moveStep;
            break;
    }

    this.updateImageTransform();
};

PhotoViewer.prototype.navigatePhotos = function(direction) {
    // Find current photo index in currentPhotos array
    if (!window.currentPhotos || window.currentPhotos.length === 0) return;
    if (!this.currentPhoto) return;

    var currentIndex = window.currentPhotos.findIndex(function(p) { return p.id === this.currentPhoto.id; }.bind(this));
    if (currentIndex === -1) return;

    var newIndex = currentIndex + direction;

    // Check bounds
    if (newIndex < 0 || newIndex >= window.currentPhotos.length) return;

    // Show next/previous photo
    this.showPhoto(window.currentPhotos[newIndex]);
};

PhotoViewer.prototype.updateNavigationButtons = function() {
    var prevBtn = document.getElementById('prev-photo-btn');
    var nextBtn = document.getElementById('next-photo-btn');

    if (!prevBtn || !nextBtn) return;

    if (!window.currentPhotos || window.currentPhotos.length === 0 || !this.currentPhoto) {
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        return;
    }

    var currentIndex = window.currentPhotos.findIndex(function(p) { return p.id === this.currentPhoto.id; }.bind(this));
    if (currentIndex === -1) {
        prevBtn.disabled = true;
        nextBtn.disabled = true;
        return;
    }

    // Disable prev if at start
    prevBtn.disabled = currentIndex === 0;

    // Disable next if at end
    nextBtn.disabled = currentIndex === window.currentPhotos.length - 1;
};

PhotoViewer.prototype.toggleDetails = function() {
    var detailsPanel = document.getElementById('photo-details-panel');
    this.detailsVisible = !this.detailsVisible;

    if (this.detailsVisible) {
        detailsPanel.classList.add('visible');
    } else {
        detailsPanel.classList.remove('visible');
    }
};

PhotoViewer.prototype.closeViewer = function() {
    var modal = document.getElementById('photo-modal');
    modal.style.display = 'none';
    this.currentPhoto = null;

    // Hide details panel
    var detailsPanel = document.getElementById('photo-details-panel');
    detailsPanel.classList.remove('visible');
    this.detailsVisible = false;
};

PhotoViewer.prototype.formatFileSize = function(bytes) {
    if (bytes === 0) return '0 B';
    var k = 1024;
    var sizes = ['B', 'KB', 'MB', 'GB'];
    var i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Initialize photo viewer
var photoViewer = new PhotoViewer();

// Override the showPhotoModal function in modal.js
function showPhotoModal(photo) {
    photoViewer.showPhoto(photo);
}
