/**
 * @category Shared
 * @file toast.js
 * Short messages after saving, deleting or sending
 */

const TOAST_SUCCESS_DESKTOP_MS = 900;
const TOAST_SUCCESS_MOBILE_MS = 500;
const TOAST_ERROR_MS = 3000;
const TOAST_MOBILE_QUERY = '(max-width: 992px)';

let toastTimer = null;

/**
 * Returns how long a success message stays visible.
 * @returns {number} Duration in milliseconds.
 */
function getToastSuccessDuration() {
    const isMobile = window.matchMedia(TOAST_MOBILE_QUERY).matches;
    return isMobile ? TOAST_SUCCESS_MOBILE_MS : TOAST_SUCCESS_DESKTOP_MS;
}

/**
 * Shows a message in the shared toast.
 * @param {string} message - Text to show.
 * @param {Object} [options]
 * @param {boolean} [options.icon=false] - Shows the board icon.
 * @param {boolean} [options.slide=false] - Slides the toast in from below.
 * @param {number} [options.duration] - Visible time in ms; 0 keeps it until the page changes.
 * @returns {void}
 */
function showToast(message, { icon = false, slide = false, duration = getToastSuccessDuration() } = {}) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.classList.toggle('toast--icon', icon);
    toast.classList.toggle('toast--slide', slide);
    toast.hidden = false;
    toast.querySelector('.toast__text').textContent = message;
    if (duration > 0) toastTimer = setTimeout(hideToast, duration);
}

/**
 * Shows an error message long enough to read it.
 * @param {string} message - Text to show.
 * @returns {void}
 */
function showErrorToast(message) {
    showToast(message, { duration: TOAST_ERROR_MS });
}

/**
 * Hides the shared toast.
 * @returns {void}
 */
function hideToast() {
    const toast = document.getElementById('toast');
    if (toast) toast.hidden = true;
}
