/**
 * @category Shared
 * @file confirm-dialog.js
 * Confirmation before deleting, shared by the board and the contacts page
 */

/**
 * Asks before deleting; only "Delete" runs the callback.
 * Cancel, Escape and a click beside the dialog close it.
 * @param {Function} onConfirm - Called when the user confirms.
 * @returns {void}
 */
function showDeleteConfirm(onConfirm) {
    const dialog = document.getElementById('delete-dialog');
    dialog.querySelector('[data-confirm="delete"]').onclick = () => { dialog.close(); onConfirm(); };
    dialog.querySelector('[data-confirm="cancel"]').onclick = () => dialog.close();
    dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
    dialog.showModal();
}
