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
    let pressedOutside = false;
    /** Closes the dialog and runs the callback. */
    dialog.querySelector('[data-confirm="delete"]').onclick = () => { dialog.close(); onConfirm(); };
    /** Closes the dialog without deleting. */
    dialog.querySelector('[data-confirm="cancel"]').onclick = () => dialog.close();
    /** Remembers whether the press started beside the dialog. */
    dialog.onpointerdown = event => { pressedOutside = event.target === dialog; };
    /** Closes the dialog on a click that started and ended beside it. */
    dialog.onclick = event => { if (pressedOutside && event.target === dialog) dialog.close(); };
    dialog.showModal();
}
