/**
 * @category Board
 * @file taskboard-edit.js
 * Edit-Modus, Kontakte, Subtasks, Delete, Status-Updates, Drag & Drop
 */

/* ==========================================================================
   1. EDIT MODE
   ========================================================================== */

/** IDs of the inputs that must be filled before an edited task is saved. @type {string[]} */
const EDIT_REQUIRED_INPUT_IDS = ['edit-title', 'edit-date'];

/** Number of avatars shown under the assigned field before a counter takes over. @type {number} */
const EDIT_MAX_AVATARS = 5;

/**
 * Opens the edit form for a task in the overlay.
 * @async
 * @param {string} taskId
 * @returns {Promise<void>}
 */
async function editTask(taskId) {
    const task = boardTaskCache[taskId];
    if (!task) return;
    currentEditContacts = task.assignedTo ? [...task.assignedTo] : [];
    const allContacts = await getContactsMap();
    const overlayCard = document.querySelector('#task-overlay .overlay-card');
    overlayCard.innerHTML = getEditTaskTemplate(task, taskId);
    overlayCard.scrollTop = 0;
    fillContactDropdown(allContacts);
    renderEditContactBadges();
    renderEditSubtasks(task.subtasks || []);
    initEditForm();
}

/**
 * Wires the edit form: required errors, contact field and subtask field.
 * @returns {void}
 */
function initEditForm() {
    getEditRequiredInputs().forEach(input => {
        input.addEventListener('input', () => {
            if (isInputFilled(input)) setRequiredError(input, false);
        });
    });
    initEditContactSearch();
    initEditSubtaskInput();
    setupDropdownScrollClose();
}

/**
 * Returns the required inputs of the edit form in visual order.
 * @returns {HTMLInputElement[]}
 */
function getEditRequiredInputs() {
    return EDIT_REQUIRED_INPUT_IDS.map(id => document.getElementById(id));
}

/**
 * Shows the errors of the empty required fields and focuses the first one.
 * @returns {boolean} True if every required field is filled.
 */
function validateEditForm() {
    const inputs = getEditRequiredInputs();
    inputs.forEach(input => setRequiredError(input, !isInputFilled(input)));
    const firstEmpty = inputs.find(input => !isInputFilled(input));
    firstEmpty?.focus();
    return !firstEmpty;
}

/**
 * Collects all form data to build an updated task object.
 * @returns {Object}
 */
function buildUpdatedTaskData() {
    const activePrioBtn = document.querySelector('.edit-form .prio.active');
    return {
        title: document.getElementById('edit-title').value.trim(),
        description: document.getElementById('edit-description').value.trim(),
        dueDate: document.getElementById('edit-date').value,
        priority: activePrioBtn ? activePrioBtn.dataset.prio : 'low',
        subtasks: getEditSubtasks(),
        assignedTo: currentEditContacts
    };
}

/**
 * Saves edited task changes to Firebase and updates the UI.
 * Ok stays locked while saving, so a double click saves only once.
 * @async
 * @param {string} taskId
 * @returns {Promise<void>}
 */
async function saveTaskEdit(taskId) {
    commitPendingEditSubtasks();
    if (!validateEditForm()) return;
    const updatedData = buildUpdatedTaskData();
    const okButton = document.querySelector('.edit-footer .create_btn');
    okButton.disabled = true;
    try {
        await firebase.database().ref('tasks/' + taskId).update(updatedData);
        boardTaskCache[taskId] = { ...boardTaskCache[taskId], ...updatedData };
        openTaskDetail(taskId);
        renderBoard();
    } catch (e) {
        console.error('Error saving task:', e);
        showErrorToast('Task could not be saved');
        okButton.disabled = false;
    }
}

/**
 * Sets the priority selection in edit mode.
 * @param {string} prio - 'urgent' | 'medium' | 'low'
 * @returns {void}
 */
function setEditPriority(prio) {
    document.querySelectorAll('.edit-form .prio')
        .forEach(btn => setPrioActive(btn, btn.dataset.prio === prio));
}

/**
 * Overrides core task building to include correct board column status.
 * @returns {Object}
 */
function buildTaskObject() {
    const status = (typeof currentSelectedStatus !== 'undefined' && currentSelectedStatus)
        ? currentSelectedStatus : DEFAULT_BOARD_STATUS;
    return {
        title: document.getElementById('titleInput').value.trim(),
        description: document.getElementById('descriptionBox').value.trim(),
        dueDate: document.getElementById('dateInput').value.trim(),
        priority: getActivePriority(),
        category: document.getElementById('categoryInput')?.dataset.value || '',
        assignedTo: getAssignedContacts(),
        subtasks: getSubtasks(),
        status,
        createdAt: Date.now()
    };
}

/**
 * Callback for successful task creation on the board page.
 * @param {HTMLButtonElement} createButton - Create Task button, locked while saving.
 * @returns {void}
 */
function handleTaskCreatedSuccess(createButton) {
    closeAddTaskModal();
    createButton.disabled = false;
    showToast('Task added to board', { icon: true });
}

/* ==========================================================================
   2. CONTACTS
   ========================================================================== */

/**
 * Fills the contact list of the edit form and marks the assigned contacts.
 * @param {Object} allContacts - Contacts keyed by id.
 * @returns {void}
 */
function fillContactDropdown(allContacts) {
    const list = document.getElementById('edit-contact-list');
    if (!list) return;
    list.innerHTML = '';
    getSortedEditContactEntries(allContacts).forEach(([contactId, contact]) => {
        const label = createContactLabel(contactId, contact);
        if (!label) return;
        const isAssigned = currentEditContacts.some(c => c.id === contactId);
        label.classList.toggle('selected', isAssigned);
        label.querySelector('input').checked = isAssigned;
        list.appendChild(label);
    });
}

/**
 * Wires the assigned field: open on click, filter while typing, close on a click outside.
 * A click into the field keeps the list open while a search text is present.
 * The outside click is caught early, because the overlay card stops clicks from bubbling.
 * @returns {void}
 */
function initEditContactSearch() {
    const wrapper = document.getElementById('edit-assigned-select');
    const search = document.getElementById('edit-assigned-search');
    const list = document.getElementById('edit-contact-list');
    wrapper.addEventListener('click', (event) => {
        if (list.contains(event.target) || (search.value && !event.target.closest('.selector_arrow'))) return;
        setEditContactListOpen(!list.classList.contains('open'));
        search.focus();
    });
    search.addEventListener('input', () => {
        if (!list.classList.contains('open')) setEditContactListOpen(true);
        filterAssignedContacts(search, list);
    });
    list.addEventListener('change', handleEditContactChange);
    document.addEventListener('click', handleEditOutsideClick, true);
}

/**
 * Opens or closes the contact list of the edit form; closing clears the search.
 * The list opens inside the form, so it scrolls into view below the field.
 * @param {boolean} isOpen - Target state of the list.
 * @returns {void}
 */
function setEditContactListOpen(isOpen) {
    const wrapper = document.getElementById('edit-assigned-select');
    const list = document.getElementById('edit-contact-list');
    const search = document.getElementById('edit-assigned-search');
    if (!wrapper || !list) return;
    setDropdownOpen(wrapper, list, isOpen);
    wrapper.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
        list.scrollIntoView({ block: 'nearest' });
        return;
    }
    search.value = '';
    filterAssignedContacts(search, list);
}

/**
 * Closes the contact list of the edit form after a click outside its field.
 * @param {MouseEvent} event
 * @returns {void}
 */
function handleEditOutsideClick(event) {
    const wrapper = document.getElementById('edit-assigned-select');
    if (wrapper && !wrapper.contains(event.target)) setEditContactListOpen(false);
}

/**
 * Adds or removes a contact when its checkbox in the edit list changes.
 * @param {Event} event - Change event from the contact list.
 * @returns {void}
 */
function handleEditContactChange(event) {
    const checkbox = event.target;
    const contactId = checkbox.dataset.contactid;
    checkbox.closest('.dropdown_item').classList.toggle('selected', checkbox.checked);
    currentEditContacts = currentEditContacts.filter(c => c.id !== contactId);
    if (checkbox.checked) currentEditContacts.push(mapContactToBadge(contactId, boardContactsCache?.[contactId]));
    renderEditContactBadges();
}

/**
 * Shows the avatars of the assigned contacts under the assigned field.
 * @returns {void}
 */
function renderEditContactBadges() {
    const container = document.getElementById('edit-assigned-badges');
    if (!container) return;
    const avatars = currentEditContacts.slice(0, EDIT_MAX_AVATARS).map(u =>
        `<div class="dropdown_avatar" style="background-color: ${sanitizeColor(u.color)}">${escapeHtml(u.initials)}</div>`);
    const remaining = currentEditContacts.length - EDIT_MAX_AVATARS;
    if (remaining > 0) avatars.push(`<div class="dropdown_avatar">+${remaining}</div>`);
    container.innerHTML = avatars.join('');
}

/* ==========================================================================
   3. SUBTASKS
   ========================================================================== */

/**
 * Lists the subtasks of the task in the edit form and keeps their done state.
 * @param {Array<Object|string>} subtasks
 * @returns {void}
 */
function renderEditSubtasks(subtasks) {
    const list = document.getElementById('edit-subtask-list');
    subtasks.forEach(subtask => {
        const title = typeof subtask === 'string' ? subtask : subtask?.title || '';
        const li = createSubtaskElement(title);
        li.dataset.completed = String(Boolean(subtask?.completed));
        list.appendChild(li);
    });
}

/**
 * Wires the subtask field of the edit form like the one of the add task form.
 * @returns {void}
 */
function initEditSubtaskInput() {
    const input = document.getElementById('edit-subtask-input');
    const list = document.getElementById('edit-subtask-list');
    const wrapper = input.closest('.subtask_input');
    document.getElementById('edit-subtask-add').addEventListener('click', () => handleAddSubtask(input, list, wrapper));
    document.getElementById('edit-subtask-clear').addEventListener('click', () => clearSubtaskInput(input, wrapper));
    input.addEventListener('input', () => toggleSubtaskActions(input, wrapper));
    input.addEventListener('keydown', (event) => {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        handleAddSubtask(input, list, wrapper);
    });
}

/**
 * Takes over subtasks that are still being typed or edited in the edit form.
 * @returns {void}
 */
function commitPendingEditSubtasks() {
    const input = document.getElementById('edit-subtask-input');
    const list = document.getElementById('edit-subtask-list');
    finishOpenSubtaskEdits(list);
    handleAddSubtask(input, list, input.closest('.subtask_input'));
}

/**
 * Collects the subtasks listed in the edit form.
 * @returns {{title: string, completed: boolean}[]}
 */
function getEditSubtasks() {
    return Array.from(document.querySelectorAll('#edit-subtask-list li')).map(li => ({
        title: getSubtaskTitle(li.querySelector('.subtask_text')),
        completed: li.dataset.completed === 'true'
    }));
}

/* ==========================================================================
   4. ACTIONS (DELETE, STATUS UPDATE, DRAG & DROP)
   ========================================================================== */

/**
 * Clears a specific task from local board caches.
 * @param {string} taskId
 * @returns {void}
 */
function clearTaskFromCache(taskId) {
    delete boardTaskCache[taskId];
    writeBoardCache(boardTaskCache);
}

/**
 * Asks for confirmation, then deletes the task.
 * The task leaves the cache only after Firebase removed it.
 * @async
 * @param {string} taskId
 * @returns {Promise<void>}
 */
async function deleteTask(taskId) {
    showDeleteConfirm(async () => {
        try {
            await firebase.database().ref('tasks/' + taskId).remove();
            clearTaskFromCache(taskId);
            showToast('Task deleted');
        } catch (error) {
            console.error('Failed to delete task:', error);
            showErrorToast('Task could not be deleted');
        } finally {
            closeTaskDetail();
            renderBoard();
        }
    });
}

/**
 * Updates the completion status of a subtask in Firebase.
 * @async
 * @param {string} taskId
 * @param {number} index
 * @param {boolean} completed
 * @returns {Promise<void>}
 */
async function updateSubtaskStatus(taskId, index, completed) {
    const subtaskRef = firebase.database().ref(`tasks/${taskId}/subtasks/${index}`);
    const snapshot = await subtaskRef.once('value');
    const oldSubtask = snapshot.val();
    const updatedSubtask = typeof oldSubtask === 'string'
        ? { title: oldSubtask, completed }
        : { ...oldSubtask, completed };
    await subtaskRef.set(updatedSubtask);
    await renderBoard();
    openTaskDetail(taskId);
}

/**
 * Finalizes task movement via drag-and-drop.
 * @param {string} taskId
 * @param {string} newStatus
 * @returns {void}
 */
function onDrop(taskId, newStatus) {
    if (!taskId) return;
    firebase.database().ref('tasks/' + taskId).update({ status: newStatus }).then(() => renderBoard());
}

/**
 * Moves a task to a new status column (mobile detail view).
 * @param {string} taskId
 * @param {string} newStatus
 * @returns {void}
 */
function moveTaskToStatus(taskId, newStatus) {
    if (!taskId || !BOARD_STATUSES.includes(newStatus)) return;
    firebase.database().ref('tasks/' + taskId).update({ status: newStatus })
        .then(() => {
            if (boardTaskCache[taskId]) boardTaskCache[taskId].status = newStatus;
            closeTaskDetail();
            renderBoard();
        });
}