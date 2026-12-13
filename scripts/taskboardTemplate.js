/**
 * @category Board
 * @file taskboard_template.js
 * HTML-Templates für Cards, Detail-Ansicht und Edit-Formular
 */

/** --- USER BADGE HELPERS --- **/

function renderCardBadge(u, index) {
    const ml = index === 0 ? '0' : '-12px';
    const safeColor = sanitizeColor(u.color);
    return `<div class="user-badge" style="background-color:${safeColor};z-index:${10 - index};margin-left:${ml};">
    ${escapeHtml(resolveUserInitials(u))}
  </div>`;
}

function renderDetailBadge(u) {
    const name = u.name || 'Unknown';
    const displayName = String(u.id || '').startsWith('self_') ? `${name} (You)` : name;
    const initials = resolveUserInitials(u);
    const safeColor = sanitizeColor(u.color);
    return `<div class="assigned-user-badge-container">
    <div class="user-badge" style="background-color:${safeColor};">${escapeHtml(initials)}</div>
    <span>${escapeHtml(displayName)}</span>
  </div>`;
}

function renderContactBadges(users, limit = 4, isDetail = false) {
    const list = ensureArray(users).filter((u) => u && typeof u === 'object');
    if (isDetail) return list.map(renderDetailBadge).join('');

    const visible = list.slice(0, limit);
    const remaining = list.length - visible.length;

    let html = visible.map(renderCardBadge).join('');

    if (remaining > 0) {
        html += `<div class="user-badge user-badge--more" style="z-index:1;margin-left:-12px;">+${remaining}</div>`;
    }

    return html;
}

/** --- SUBTASK HELPERS --- **/

function renderSubtaskItems(subtasksRaw, taskId) {
    const st = ensureArray(subtasksRaw);
    if (st.length === 0) return 'No subtasks';
    return st.map((s, i) => {
        const done = s?.completed || s?.done;
        const title = resolveSubtaskTitle(s, i);
        const icon = done ? 'checked' : 'empty';
        return `<div class="subtask-row" onclick="updateSubtaskStatus('${escapeHtml(taskId)}', ${i}, ${!done})">
      <img src="../assets/icons/checkbox_${icon}.svg"><span>${escapeHtml(title)}</span>
    </div>`;
    }).join('');
}

/** --- PROGRESS BAR HTML --- **/

function renderProgressBar(subtasksRaw) {
    const { done, total, percent } = getProgressData(subtasksRaw);
    if (total === 0) return '';
    return `<div class="progress-container">
    <div class="progress-bar"><div class="progress-fill" style="width:${percent}%"></div></div>
    <span class="subtask-text">${done}/${total} Subtasks</span>
  </div>`;
}

/** --- PRIORITY BUTTONS HTML --- **/

function renderPrioButtons(currentPrio) {
    return ['urgent', 'medium', 'low'].map((p) => {
        const active = currentPrio === p ? `active-${p}` : '';
        const label = p.charAt(0).toUpperCase() + p.slice(1);
        return `<button class="prio-btn-edit ${active}" onclick="setEditPriority('${p}')" id="prio-${p}">
      ${label}<img src="../assets/icons/prio-${p}.svg">
    </button>`;
    }).join('');
}



/**
 * Renders the move-to context menu items for a card.
 * Only shows statuses different from the current task status.
 *
 * @param {string} id - Task Firebase ID.
 * @param {string} currentStatus - Current status of the task.
 * @returns {string} HTML string of the menu items.
 */
function renderMoveToItems(id, currentStatus) {
    const currentIndex = BOARD_STATUSES.indexOf(currentStatus);

    return BOARD_STATUSES
        .filter(s => s !== currentStatus)
        .map(s => {
            const targetIndex = BOARD_STATUSES.indexOf(s);
            const arrow = targetIndex < currentIndex ? '↑' : '↓';
            const label = BOARD_STATUS_LABELS[s] || s;
            return `<div class="move-to-item" onclick="event.stopPropagation();moveTaskToStatus('${escapeHtml(id)}','${escapeHtml(s)}');closeAllMoveToMenus()">
        <span class="move-to-arrow">${arrow}</span>${label}
      </div>`;
        }).join('');
}

/**
 * Generates the HTML for a task card on the board.
 * Includes a move-to context menu button (mobile).
 *
 * @param {Object} task - The normalized task object from Firebase.
 * @param {string} id - The Firebase ID of the task.
 * @returns {string} HTML string of the task card.
 */
function getCardTemplate(task, id) {
  const rawPrio = String(task.priority || 'low').toLowerCase();
  const prio = ['urgent', 'medium', 'low'].includes(rawPrio) ? rawPrio : 'low';
    const catClass = resolveTaskCategory(task.category);
    const catText = TASK_CATEGORY_LABELS[catClass];
    const currentStatus = task.status || DEFAULT_BOARD_STATUS;
    const safeId = escapeHtml(id);

    return `<div class="card" draggable="true" onclick="event.stopPropagation();openTaskDetail('${safeId}')" ondragstart="event.dataTransfer.setData('text/plain','${safeId}')" style="position:relative;">
    <div class="badge ${catClass}">${escapeHtml(catText)}</div>
    <div class="card-content">
      <h2 class="card-title">${escapeHtml(task.title || 'No Title')}</h2>
      <p class="card-description">${escapeHtml(task.description || '')}</p>
    </div>
    ${renderProgressBar(task.subtasks)}
    <div class="card-footer">
      <div class="assigned-to-container">${renderContactBadges(task.assignedTo, 4)}</div>
      <div class="card-footer-right">
        <div class="prio-icon"><img src="../assets/icons/prio-${prio}.svg" alt="${prio}" onerror="this.style.display='none'"></div>
      </div>
    </div>
    <div class="card-move-to">
      <button class="move-to-btn" onclick="toggleMoveToMenu(event,'${safeId}')" aria-label="Move task">
        <img src="../assets/icons/move-to-icon.png" alt="Move to">
      </button>
      <div class="move-to-menu" id="move-to-menu-${safeId}">
        <div class="move-to-title">Move to</div>
        ${renderMoveToItems(safeId, currentStatus)}
      </div>
    </div>
  </div>`;
}

/**
 * Generates the HTML for the creator row of the task detail.
 * @param {{type: string, pillLabel: string, pillIcon: string, name: string}} view - Creator display data.
 * @param {string} actionHtml - Rendered profile or mail link, may be empty.
 * @returns {string} HTML string of the creator row.
 */
function getCreatorRowTemplate(view, actionHtml) {
    return `<div class="detail-creator">
      <div class="creator-who">
        <span class="creator-label">Creator:</span>
        <span class="creator-identity">
          <span class="creator-pill creator-pill--${view.type}"><span class="icon icon--${view.pillIcon}" aria-hidden="true"></span><span>${escapeHtml(view.pillLabel)}</span></span>
          <span class="creator-name">${escapeHtml(view.name)}</span>
        </span>
      </div>
      ${actionHtml}
    </div>`;
}

/**
 * Generates the HTML for the profile or mail link of the creator.
 * @param {{href: string, label: string, icon: string}} action - Link data with icon name.
 * @returns {string} HTML string of the link.
 */
function getCreatorActionTemplate(action) {
    return `<a class="creator-action" href="${escapeHtml(action.href)}"><span class="icon icon--${action.icon} creator-action-icon" aria-hidden="true"></span><span>${escapeHtml(action.label)}</span></a>`;
}

/**
 * Generates the HTML for the AI hint in the task detail header.
 * @returns {string} HTML string of the hint.
 */
function getAiBadgeTemplate() {
    return `<span class="ai-badge"><span class="icon icon--wand-stars" aria-hidden="true"></span><span class="ai-badge-text">Ai-generated ticket</span></span>`;
}

/**
 * Generates the HTML for the task detail view in the overlay.
 * @param {Object} task - Normalized task.
 * @param {string} id - Firebase ID of the task.
 * @param {{aiBadgeHtml: string, creatorHtml: string}} parts - Rendered AI hint and creator row, may be empty.
 * @returns {string} HTML string of the detail view.
 */
function getTaskDetailTemplate(task, id, parts) {
  const rawPrio = String(task.priority || 'low').toLowerCase();
  const prio = ['urgent', 'medium', 'low'].includes(rawPrio) ? rawPrio : 'low';
    const prioLabel = prio.charAt(0).toUpperCase() + prio.slice(1);
    const catClass = resolveTaskCategory(task.category);
    const catText = TASK_CATEGORY_LABELS[catClass];
    const safeId = escapeHtml(id);
    return `<div class="task-detail-card">
    <div class="detail-header">
      <div class="detail-header-tags">
        <div class="badge ${catClass}">${escapeHtml(catText)}</div>
        ${parts.aiBadgeHtml}
      </div>
      <button class="detail-close" onclick="closeTaskDetail()" aria-label="Close"><span class="icon icon--close" aria-hidden="true"></span></button>
    </div>
    <h1 class="detail-title">${escapeHtml(task.title || 'No Title')}</h1>
    <p class="detail-description">${escapeHtml(task.description || '')}</p>
    ${parts.creatorHtml}
    <div class="detail-info-row"><span class="info-label">Due date:</span><span class="info-value">${escapeHtml(formatDate(task.dueDate))}</span></div>
    <div class="detail-prio-row"><span class="info-label">Priority:</span>
      <div class="info-value-prio"><span>${escapeHtml(prioLabel)}</span><img src="../assets/icons/prio-${prio}.svg" alt="${escapeHtml(prioLabel)}"></div>
    </div>
    <div class="detail-section"><h3 class="section-title">Assigned To:</h3>
      <div class="assigned-list">${renderContactBadges(task.assignedTo, 100, true)}</div>
    </div>
    <div class="detail-section"><h3 class="section-title">Subtasks</h3>
      <div class="subtask-list">${renderSubtaskItems(task.subtasks, safeId)}</div>
    </div>
    <div class="detail-actions">
      <button class="action-btn" onclick="deleteTask('${safeId}')"><span class="icon icon--delete" aria-hidden="true"></span><span class="action-label" data-label="Delete">Delete</span></button>
      <div class="action-divider"></div>
      <button class="action-btn" onclick="editTask('${safeId}')"><span class="icon icon--edit" aria-hidden="true"></span><span class="action-label" data-label="Edit">Edit</span></button>
    </div>
  </div>`;
}

/**
 * Generates the HTML for the task edit form in the overlay.
 */
function getEditTaskTemplate(task, id) {
    const curr = (task.priority || 'low').toLowerCase();
  const safeId = escapeHtml(id);
    return `<div class="card-inner">
    <button class="close-btn-overlay" onclick="closeTaskDetail()"><img src="../assets/icons/close.svg" alt="Close"></button>
    <div class="task-edit-container"><div class="edit-scroll-area">
      <label class="edit-label">Title</label>
      <input type="text" id="edit-title" class="edit-input" value="${escapeHtml(task.title || '')}">
      <label class="edit-label">Description</label>
      <textarea id="edit-description" class="edit-textarea">${escapeHtml(task.description || '')}</textarea>
      <label class="edit-label">Due date</label>
      <input type="date" id="edit-date" class="edit-input" value="${escapeHtml(task.dueDate || '')}">
      <label class="edit-label edit-label-priority">Priority</label>
      <div class="priority-row-edit">${renderPrioButtons(curr)}</div>
      <label class="edit-label">Assigned to</label>
      <div class="custom-select-container">
        <div class="edit-input custom-select-header" onclick="toggleEditContactList()">
          <span>Select contacts to assign</span>
          <img src="../assets/icons/arrow_drop_down.png" id="dropdown-arrow">
        </div>
        <div id="edit-contact-list" class="custom-contact-list hidden"></div>
      </div>
      <div id="edit-assigned-badges" class="edit-assigned-row"></div>
      <label class="edit-label">Subtasks</label>
      <div class="subtask-input-container">
        <input type="text" id="edit-subtask-input" class="edit-input" placeholder="Add new subtask">
        <img src="../assets/icons/plus-button.svg" onclick="addSubtaskInEdit()">
      </div>
      <ul id="edit-subtask-list" class="edit-subtask-list"></ul>
    </div></div>
    <button class="save-btn" onclick="saveTaskEdit('${safeId}')">Ok <img src="../assets/icons/check.svg"></button>
  </div>`;
}