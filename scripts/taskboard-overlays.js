/* ==========================================================================
   4. MODAL MANAGEMENT (ADD TASK)
   ========================================================================== */

/** Viewports up to this width use the Add Task page instead of the dialog. @type {MediaQueryList} */
const addTaskPageViewport = window.matchMedia('(max-width: 992px)');

/** Element on which the latest pointer press started. @type {EventTarget|null} */
let lastPressTarget = null;

document.addEventListener('pointerdown', (event) => { lastPressTarget = event.target; }, true);
document.addEventListener('keydown', handleAddTaskModalEscape);
document.getElementById('addTaskModal')?.addEventListener('click', handleAddTaskBackdropClick);

/**
 * Opens the Add Task modal and sets the target column status.
 * Small viewports are sent to the Add Task page instead.
 * @param {string} [status=DEFAULT_BOARD_STATUS]
 * @returns {void}
 */
function openAddTaskModalBoard(status = DEFAULT_BOARD_STATUS) {
    if (addTaskPageViewport.matches) { window.location.href = './task-editor.html'; return; }
    currentSelectedStatus = status;
    window.currentSelectedStatus = status;
    const modal = document.getElementById('addTaskModal');
    if (!modal) return;
    modal._returnFocusTarget = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.classList.remove('hidden');
    requestAnimationFrame(() => modal.classList.add('is-open'));
    modal.setAttribute('aria-hidden', 'false');
    modal.scrollTop = 0;
    modal.querySelector('.modal-content')?.scrollTo(0, 0);
    modal.querySelector('.editor_wrapper')?.scrollTo(0, 0);
    if (typeof initTaskEditor === 'function') initTaskEditor();
}

/**
 * Closes an open dropdown of the Add Task modal first, otherwise the modal itself.
 * @param {HTMLElement} modal
 * @returns {void}
 */
function dismissAddTaskModal(modal) {
    if (modal.querySelector('.select_native.open')) closeTaskEditorDropdowns();
    else closeAddTaskModal();
}

/**
 * Dismisses the Add Task modal when the press started and ended on its background.
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleAddTaskBackdropClick(event) {
    const modal = event.currentTarget;
    const releaseTarget = document.elementFromPoint(event.clientX, event.clientY);
    if (lastPressTarget === modal && releaseTarget === modal) dismissAddTaskModal(modal);
}

/**
 * Dismisses the Add Task modal on Escape.
 * @param {KeyboardEvent} event
 * @returns {void}
 */
function handleAddTaskModalEscape(event) {
    const modal = document.getElementById('addTaskModal');
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (modal && !modal.classList.contains('hidden')) dismissAddTaskModal(modal);
}

/**
 * Closes and clears the Add Task modal and refreshes the board.
 * @returns {void}
 */
function closeAddTaskModal() {
    const modal = document.getElementById('addTaskModal');
    if (modal) {
        closeTaskEditorDropdowns();
        releaseAddTaskModalFocus(modal);
        modal.classList.remove('is-open');
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
        resetTaskForm();
    }
    renderBoard();
}

/**
 * Moves focus out of the Add Task modal before hiding it.
 * @param {HTMLElement} modal
 * @returns {void}
 */
function releaseAddTaskModalFocus(modal) {
    const activeElement = document.activeElement;
    if (!activeElement || !modal.contains(activeElement)) return;
    if (typeof activeElement.blur === 'function') activeElement.blur();
    if (!modal.contains(document.activeElement)) return;
    const fallbackTarget =
        (modal._returnFocusTarget instanceof HTMLElement && document.contains(modal._returnFocusTarget)
            ? modal._returnFocusTarget : null) ||
        document.querySelector('.add-task');
    if (fallbackTarget instanceof HTMLElement) fallbackTarget.focus();
}

/* ==========================================================================
   5. TASK DETAIL
   ========================================================================== */

/**
 * Loads a single task and enriches it with contact data.
 * @async
 * @param {string} taskId
 * @returns {Promise<Object|null>}
 */
async function fetchTaskWithContacts(taskId) {
    const [taskSnap, allContacts] = await Promise.all([
        firebase.database().ref('tasks/' + taskId).get(),
        getContactsMap()
    ]);
    const task = taskSnap.val();
    if (!task) return null;
    return normalizeTask(taskId, task, allContacts);
}

/**
 * Opens the detail view for a specific task.
 * @async
 * @param {string} taskId
 * @returns {Promise<void>}
 */
async function openTaskDetail(taskId) {
    const task = boardTaskCache[taskId] || await fetchTaskWithContacts(taskId);
    if (!task) return;
    if (typeof window.waitForFirebaseAuthReady === 'function') await window.waitForFirebaseAuthReady();
    renderTaskDetail(task, taskId, await getContactsMap());
}

/**
 * Renders the task detail overlay content.
 * @param {Object} task
 * @param {string} taskId
 * @param {Object} contacts - Contacts keyed by id, used to link the creator.
 * @returns {void}
 */
function renderTaskDetail(task, taskId, contacts) {
    const overlay = document.getElementById('task-overlay');
    if (!overlay) return;
    const parts = { aiBadgeHtml: renderAiBadge(task), creatorHtml: renderCreatorRow(task, contacts) };
    overlay.querySelector('.overlay-card').innerHTML = getTaskDetailTemplate(task, taskId, parts);
    overlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    focusTaskOverlay();
}

/**
 * Closes the task detail overlay.
 * @returns {void}
 */
function closeTaskDetail() {
    restoreCardFocus();
    setEditContactListOpen(false);
    document.getElementById('task-overlay').classList.add('hidden');
    document.body.style.overflow = 'auto';
}

/**
 * Closes task detail if the user clicks the overlay background.
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleOverlayClick(event) {
    if (event.target.id === 'task-overlay') closeTaskDetail();
}
