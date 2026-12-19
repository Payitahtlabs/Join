/**
 * @category Board
 * @file taskboard-render.js
 * Board-Rendering, Modal-Management, Suche, Task-Detail
 */

/* ==========================================================================
   1. BOARD RENDERING
   ========================================================================== */

/**
 * Normalizes a single task object with resolved contacts and subtasks.
 * @param {string} taskId
 * @param {Object} task
 * @param {Object} allContacts
 * @returns {Object}
 */
function normalizeTask(taskId, task, allContacts) {
    return {
        ...task,
        assignedTo: buildAssignedContacts(task, allContacts),
        subtasks: normalizeSubtasks(task.subtasks),
        priority: task.priority || 'low'
    };
}

/**
 * Processes all tasks and generates HTML strings per column.
 * @param {Object} tasks
 * @param {Object} allContacts
 * @returns {{ columns: Object, nextCache: Object }}
 */
function buildColumnsFromTasks(tasks, allContacts) {
    const columns = createEmptyColumns();
    const nextCache = {};
    Object.entries(tasks).forEach(([taskId, task]) => {
        const normalized = normalizeTask(taskId, task, allContacts);
        nextCache[taskId] = normalized;
        if (columns[task.status] !== undefined) columns[task.status] += getCardTemplate(normalized, taskId);
    });
    return { columns, nextCache };
}

/**
 * Fetches all required board data from Firebase in parallel.
 * @async
 * @returns {Promise<{ tasks: Object, allContacts: Object }>}
 */
async function fetchBoardData() {
    if (typeof window.waitForFirebaseAuthReady === 'function') {
        await window.waitForFirebaseAuthReady();
    }
    const tasksPromise = firebase.database().ref('tasks').get();
    const contactsPromise = getContactsMap();
    const tasksSnapshot = await tasksPromise;
    const tasks = pickSafeEntries(tasksSnapshot.val());
    const allContacts = await contactsPromise;
    return { tasks, allContacts };
}

/**
 * Loads data, normalizes it, and re-renders the entire board UI.
 * @async
 * @param {Object} [options]
 * @returns {Promise<void>}
 */
async function renderBoard(options = {}) {
    const preferCache = options?.preferCache !== false;
    const cachedTasks = preferCache ? readBoardCache() : {};
    if (Object.keys(cachedTasks).length) {
        boardTaskCache = cachedTasks;
        renderColumnHTML(buildColumnsFromCachedTasks(cachedTasks));
    }
    try {
        const { tasks, allContacts } = await fetchBoardData();
        const { columns, nextCache } = buildColumnsFromTasks(tasks, allContacts);
        boardTaskCache = nextCache;
        renderColumnHTML(columns);
        writeBoardCache(nextCache);
    } catch (error) {
        console.error('Error rendering board:', error);
    }
}

/**
 * Injects generated HTML into the board columns and sets drag-and-drop attributes.
 * @param {Object} columns
 * @returns {void}
 */
function renderColumnHTML(columns) {
    BOARD_STATUSES.forEach(status => {
        const col = document.querySelector(`#${status} .task-list`);
        if (!col) return;
        col.innerHTML = columns[status] || `<div class="empty-msg">No tasks ${BOARD_STATUS_LABELS[status]}</div>`;
        col.parentElement.setAttribute('ondragover', 'event.preventDefault()');
        col.parentElement.setAttribute('ondrop', `onDrop(event.dataTransfer.getData('text/plain'),'${status}')`);
    });
}

/* ==========================================================================
   2. MOVE-TO MENU
   ========================================================================== */

/**
 * Closes all open move-to menus on the board.
 * @returns {void}
 */
function closeAllMoveToMenus() {
    document.querySelectorAll('.move-to-menu:popover-open').forEach(menu => menu.hidePopover());
}

/**
 * Opens the move-to menu of a card, anchored to the button that was tapped.
 * Only one button carries the anchor, so the menu always finds its own button.
 * @param {Event} e - The click event.
 * @param {string} id - Task Firebase ID.
 * @returns {void}
 */
function toggleMoveToMenu(e, id) {
    e.stopPropagation();
    const menu = document.getElementById(`move-to-menu-${id}`);
    document.querySelectorAll('.move-to-btn').forEach(btn => btn.style.removeProperty('anchor-name'));
    e.currentTarget.style.setProperty('anchor-name', '--move-to-button');
    menu.showPopover();
}

/**
 * Closes an open move-to menu on a tap outside it and swallows that tap,
 * so it does not open a card or reopen the menu at the same time.
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleMoveToOutsideClick(event) {
    const openMenu = document.querySelector('.move-to-menu:popover-open');
    if (!openMenu || openMenu.contains(event.target)) return;
    event.stopPropagation();
    event.preventDefault();
    openMenu.hidePopover();
}

/**
 * Keeps aria-expanded of a move-to button in step with its menu.
 * @param {ToggleEvent} event - Toggle event of a popover.
 * @returns {void}
 */
function syncMoveToButton(event) {
    if (!event.target.classList?.contains('move-to-menu')) return;
    const button = event.target.closest('.card-move-to')?.querySelector('.move-to-btn');
    button?.setAttribute('aria-expanded', String(event.newState === 'open'));
}

/**
 * Closes the innermost open layer of the board on Escape:
 * the move-to menu, then the contact list of the edit form, then the task overlay.
 * Focus goes back to the control that opened the layer.
 * @param {KeyboardEvent} event
 * @returns {void}
 */
function handleBoardEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const openMenu = document.querySelector('.move-to-menu:popover-open');
    const contactList = document.querySelector('#edit-contact-list.open');
    const overlay = document.getElementById('task-overlay');
    if (openMenu) {
        openMenu.hidePopover();
        openMenu.closest('.card-move-to').querySelector('.move-to-btn').focus();
    } else if (contactList) {
        setEditContactListOpen(false);
        document.getElementById('edit-assigned-search').focus();
    } else if (overlay && !overlay.classList.contains('hidden')) closeTaskDetail();
}

/**
 * Closes the open move-to menu once its button scrolls out of sight.
 * Small scroll movements keep it open, because touch devices scroll a little on their own while tapping.
 * @returns {void}
 */
function closeHiddenMoveToMenu() {
    const openMenu = document.querySelector('.move-to-menu:popover-open');
    if (!openMenu) return;
    const button = openMenu.closest('.card-move-to').querySelector('.move-to-btn');
    if (!isMoveToButtonVisible(button)) openMenu.hidePopover();
}

/** Distance from the button corners at which visibility is checked; skips the rounded corners. @type {number} */
const MOVE_TO_CORNER_INSET = 4;

/**
 * Checks whether a move-to button can still be seen: not outside the window or its card row,
 * and not behind the header or the navigation. The open menu itself does not count as cover.
 * @param {HTMLElement} button - Move-to button of a card.
 * @returns {boolean} True if both corners of the button are uncovered.
 */
function isMoveToButtonVisible(button) {
    const rect = button.getBoundingClientRect();
    const menu = button.closest('.card-move-to').querySelector('.move-to-menu');
    return [[rect.left + MOVE_TO_CORNER_INSET, rect.top + MOVE_TO_CORNER_INSET], [rect.right - MOVE_TO_CORNER_INSET, rect.bottom - MOVE_TO_CORNER_INSET]].every(([x, y]) => {
        const topLayer = document.elementsFromPoint(x, y).find(element => !menu.contains(element));
        return Boolean(topLayer && button.contains(topLayer));
    });
}

document.addEventListener('click', handleMoveToOutsideClick, true);
document.addEventListener('toggle', syncMoveToButton, true);
document.addEventListener('keydown', handleBoardEscape);
document.addEventListener('dragstart', (event) => event.target.closest?.('.card')?.classList.add('card--dragging'));
document.addEventListener('dragend', (event) => event.target.closest?.('.card')?.classList.remove('card--dragging'));
document.addEventListener('scroll', closeHiddenMoveToMenu, { capture: true, passive: true });

/* ==========================================================================
   3. SEARCH
   ========================================================================== */

document.getElementById('task-search')?.addEventListener('input', (event) => {
    const searchTerm = event.target.value.toLowerCase();
    if (searchTerm.length >= 3 || searchTerm.length === 0) filterTasks(searchTerm);
});

document.getElementById('task-search')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') closeSearchKeyboard();
});
document.querySelector('.search-icon-btn')?.addEventListener('click', handleSearchIconClick);
document.querySelector('.board')?.addEventListener('touchmove', closeSearchKeyboard, { passive: true });

/**
 * Takes the focus out of the board search, which closes the on-screen keyboard.
 * @returns {void}
 */
function closeSearchKeyboard() {
    document.getElementById('task-search')?.blur();
}

/**
 * Confirms a typed search term or, without one, puts the cursor into the search field.
 * @returns {void}
 */
function handleSearchIconClick() {
    const search = document.getElementById('task-search');
    if (search.value) closeSearchKeyboard();
    else search.focus();
}

/**
 * Checks if a task matches the search criteria.
 * @param {Object} task
 * @param {string} term
 * @returns {boolean}
 */
function taskMatchesTerm(task, term) {
    const title = (task.title || '').toLowerCase();
    const description = (task.description || '').toLowerCase();
    const euDate = (task.dueDate || '').split('-').reverse().join('.');
    return title.includes(term) || description.includes(term) || euDate.includes(term);
}

/**
 * Filters the board based on a search term.
 * @async
 * @param {string} term
 * @returns {Promise<void>}
 */
async function filterTasks(term) {
    const noResultsEl = document.getElementById('board-no-results');
    const searchTermEl = document.getElementById('board-search-term');
    const filteredColumns = createEmptyColumns();
    Object.entries(boardTaskCache).forEach(([taskId, task]) => {
        if (taskMatchesTerm(task, term) && filteredColumns[task.status] !== undefined) {
            filteredColumns[task.status] += getCardTemplate(task, taskId);
        }
    });
    const noResults = term.length > 0 && Object.values(filteredColumns).every(html => html === '');
    if (noResultsEl) noResultsEl.classList.toggle('hidden', !noResults);
    if (searchTermEl) searchTermEl.textContent = term;
    renderColumnHTML(filteredColumns);
}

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
}

/**
 * Closes the task detail overlay.
 * @returns {void}
 */
function closeTaskDetail() {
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

/* ==========================================================================
   6. TOASTS
   ========================================================================== */

/**
 * Shows a delete confirmation toast overlay.
 * @param {Function} callback - Called on confirm.
 * @returns {void}
 */
function showDeleteToast(callback) {
    const overlay = document.getElementById('toastOverlay');
    const confirmBtn = document.getElementById('toastConfirm');
    const cancelBtn = document.getElementById('toastCancel');
    overlay.classList.remove('hidden');
    const close = () => overlay.classList.add('hidden');
    confirmBtn.onclick = () => { callback(); close(); };
    cancelBtn.onclick = close;
}

/**
 * Shows a brief success toast notification.
 * @param {string} [message="Task gelöscht"]
 * @returns {void}
 */
function showSuccessToast(message = 'Task gelöscht') {
    const toast = document.getElementById('successToast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 250);
    }, 2500);
}