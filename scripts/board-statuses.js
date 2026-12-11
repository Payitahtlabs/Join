/**
 * @category Board
 * @file board-statuses.js
 * Board columns: order, display labels and the default status for new tasks.
 */

/** All valid board status columns in display order. @type {string[]} */
const BOARD_STATUSES = ['triage', 'todo', 'in-progress', 'await-feedback', 'done'];

/** Status for new tasks and for tasks without a valid status. @type {string} */
const DEFAULT_BOARD_STATUS = 'triage';

/** Display label per board status. @type {Object<string, string>} */
const BOARD_STATUS_LABELS = {
    'triage': 'Triage',
    'todo': 'To do',
    'in-progress': 'In progress',
    'await-feedback': 'Await feedback',
    'done': 'Done'
};

/**
 * Creates an empty HTML bucket for every board status.
 * @returns {Object<string, string>} Map of status to an empty string.
 */
function createEmptyColumns() {
    return Object.fromEntries(BOARD_STATUSES.map((status) => [status, '']));
}
