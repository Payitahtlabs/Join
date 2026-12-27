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
    /** Closes the dialog and runs the callback. */
    dialog.querySelector('[data-confirm="delete"]').onclick = () => { dialog.close(); onConfirm(); };
    /** Closes the dialog without deleting. */
    dialog.querySelector('[data-confirm="cancel"]').onclick = () => dialog.close();
    /**
     * Closes the dialog on a click beside it.
     * @param {MouseEvent} event - Click inside the dialog element.
     */
    dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
    dialog.showModal();
}
