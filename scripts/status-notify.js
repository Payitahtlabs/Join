/**
 * @category Board
 * @file status-notify.js
 * Saves a status change and rings the n8n workflow that mails the ticket creator.
 */

/** Address of the n8n webhook that receives the id of a moved ticket. @type {string} */
const STATUS_WEBHOOK_URL = 'https://maveralabs.app.n8n.cloud/webhook/join-status-changed';

/** Wait before the single second ring after a failed one, in milliseconds. @type {number} */
const STATUS_RETRY_DELAY_MS = 2000;

/** Longest wait for an answer of the webhook, in milliseconds. @type {number} */
const STATUS_TIMEOUT_MS = 8000;

/** Lowest HTTP status that counts as a failed ring. @type {number} */
const STATUS_SERVER_ERROR_FROM = 500;

/**
 * Tells whether a ticket came in by e-mail and has an address to notify.
 * @param {Object} [task] - Cached board task.
 * @returns {boolean} True for an AI-generated ticket of an external creator with an e-mail.
 */
function isMailTicket(task) {
    return task?.aiGenerated === true && task.creator?.type === 'extern' && Boolean(task.creator.email);
}

/**
 * Sends the ticket id to the status webhook.
 * @async
 * @param {string} taskId - Id of the moved ticket.
 * @returns {Promise<boolean>} False if the webhook was not reached or answered with a server error.
 */
async function ringStatusWebhook(taskId) {
    try {
        const response = await fetch(STATUS_WEBHOOK_URL, {
            method: 'POST',
            body: new URLSearchParams({ taskId }),
            keepalive: true,
            signal: AbortSignal.timeout(STATUS_TIMEOUT_MS)
        });
        return response.status < STATUS_SERVER_ERROR_FROM;
    } catch {
        return false;
    }
}

/**
 * Rings the status webhook and rings once more if the first ring failed.
 * @async
 * @param {string} taskId - Id of the moved ticket.
 * @returns {Promise<void>}
 */
async function notifyStatusChange(taskId) {
    if (await ringStatusWebhook(taskId)) return;
    setTimeout(() => ringStatusWebhook(taskId), STATUS_RETRY_DELAY_MS);
}

/**
 * Saves the new status of a ticket and, while the automation is switched on,
 * notifies the workflow after a real column change of a mail ticket.
 * @async
 * @param {string} taskId - Id of the moved ticket.
 * @param {string} newStatus - Target board status.
 * @returns {Promise<void>}
 */
async function saveTaskStatus(taskId, newStatus) {
    const task = boardTaskCache[taskId];
    const hasChanged = Boolean(task) && task.status !== newStatus;
    await firebase.database().ref('tasks/' + taskId).update({ status: newStatus });
    if (boardTaskCache[taskId]) boardTaskCache[taskId].status = newStatus;
    writeBoardCache(boardTaskCache);
    if (AUTOMATION_ACTIVE && hasChanged && isMailTicket(task)) notifyStatusChange(taskId);
}

/**
 * Saves a status change, reports a failed save and redraws the board.
 * @async
 * @param {string} taskId - Id of the moved ticket.
 * @param {string} newStatus - Target board status.
 * @returns {Promise<void>}
 */
async function changeTaskStatus(taskId, newStatus) {
    try {
        await saveTaskStatus(taskId, newStatus);
    } catch {
        showErrorToast('Task could not be moved');
    }
    renderBoard();
}
