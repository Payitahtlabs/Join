/**
 * @category Board
 * @file taskboard-render.js
 * Board rendering, move-to menu, search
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
 * Loads data, normalizes it, and re-renders the entire board UI; reports a failed load.
 * @async
 * @param {Object} [options]
 * @returns {Promise<void>}
 */
async function renderBoard(options = {}) {
    const cachedTasks = options?.preferCache !== false ? readBoardCache() : {};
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
    } catch {
        showErrorToast('Tasks could not be loaded');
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
        col.parentElement.setAttribute('ondrop', `event.preventDefault();onDrop(event.dataTransfer.getData('text/plain'),'${status}')`);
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
 * An open confirm dialog closes on its own and keeps the layers behind it.
 * @param {KeyboardEvent} event
 * @returns {void}
 */
function handleBoardEscape(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog:modal')) return;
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
