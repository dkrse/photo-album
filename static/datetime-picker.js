// Initialize Flatpickr for datetime inputs
document.addEventListener('DOMContentLoaded', () => {
    // Upload form datetime picker
    const uploadDatetime = flatpickr("#custom-datetime", {
        enableTime: true,
        time_24hr: true,
        dateFormat: "d.m.Y H:i",
        locale: "sk",
        allowInput: false
    });

    // Edit form datetime picker
    const editDatetime = flatpickr("#edit-custom-datetime", {
        enableTime: true,
        time_24hr: true,
        dateFormat: "d.m.Y H:i",
        locale: "sk",
        allowInput: false
    });

    // Search filter date pickers (date only, no time)
    const dateFromPicker = flatpickr("#date-from", {
        dateFormat: "d.m.Y",
        locale: "sk",
        allowInput: false,
        onChange: function(selectedDates, dateStr, instance) {
            if (typeof loadPhotos === 'function') {
                loadPhotos();
            }
        }
    });

    const dateToPicker = flatpickr("#date-to", {
        dateFormat: "d.m.Y",
        locale: "sk",
        allowInput: false,
        onChange: function(selectedDates, dateStr, instance) {
            if (typeof loadPhotos === 'function') {
                loadPhotos();
            }
        }
    });

    // Exclude date range pickers
    const excludeDateFromPicker = flatpickr("#exclude-date-from", {
        dateFormat: "d.m.Y",
        locale: "sk",
        allowInput: false,
        onChange: function(selectedDates, dateStr, instance) {
            if (typeof loadPhotos === 'function') {
                loadPhotos();
            }
        }
    });

    const excludeDateToPicker = flatpickr("#exclude-date-to", {
        dateFormat: "d.m.Y",
        locale: "sk",
        allowInput: false,
        onChange: function(selectedDates, dateStr, instance) {
            if (typeof loadPhotos === 'function') {
                loadPhotos();
            }
        }
    });

    // Make flatpickr instances globally accessible
    window.uploadDatetimePicker = uploadDatetime;
    window.editDatetimePicker = editDatetime;
    window.dateFromPicker = dateFromPicker;
    window.dateToPicker = dateToPicker;
    window.excludeDateFromPicker = excludeDateFromPicker;
    window.excludeDateToPicker = excludeDateToPicker;
});
