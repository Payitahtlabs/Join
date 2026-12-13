/**
 * @category Board
 * @file taskboard_template.js
 * HTML-Templates für Cards, Detail-Ansicht und Edit-Formular
 */

/** --- DETAIL ICONS (inline, colored via currentColor) --- **/

const DETAIL_ICONS = {
    close: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.9998 13.4L7.0998 18.3C6.91647 18.4834 6.68314 18.575 6.3998 18.575C6.11647 18.575 5.88314 18.4834 5.6998 18.3C5.51647 18.1167 5.4248 17.8834 5.4248 17.6C5.4248 17.3167 5.51647 17.0834 5.6998 16.9L10.5998 12L5.6998 7.10005C5.51647 6.91672 5.4248 6.68338 5.4248 6.40005C5.4248 6.11672 5.51647 5.88338 5.6998 5.70005C5.88314 5.51672 6.11647 5.42505 6.3998 5.42505C6.68314 5.42505 6.91647 5.51672 7.0998 5.70005L11.9998 10.6L16.8998 5.70005C17.0831 5.51672 17.3165 5.42505 17.5998 5.42505C17.8831 5.42505 18.1165 5.51672 18.2998 5.70005C18.4831 5.88338 18.5748 6.11672 18.5748 6.40005C18.5748 6.68338 18.4831 6.91672 18.2998 7.10005L13.3998 12L18.2998 16.9C18.4831 17.0834 18.5748 17.3167 18.5748 17.6C18.5748 17.8834 18.4831 18.1167 18.2998 18.3C18.1165 18.4834 17.8831 18.575 17.5998 18.575C17.3165 18.575 17.0831 18.4834 16.8998 18.3L11.9998 13.4Z"/></svg>',
    delete: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 21C6.45 21 5.97917 20.8042 5.5875 20.4125C5.19583 20.0208 5 19.55 5 19V6C4.71667 6 4.47917 5.90417 4.2875 5.7125C4.09583 5.52083 4 5.28333 4 5C4 4.71667 4.09583 4.47917 4.2875 4.2875C4.47917 4.09583 4.71667 4 5 4H9C9 3.71667 9.09583 3.47917 9.2875 3.2875C9.47917 3.09583 9.71667 3 10 3H14C14.2833 3 14.5208 3.09583 14.7125 3.2875C14.9042 3.47917 15 3.71667 15 4H19C19.2833 4 19.5208 4.09583 19.7125 4.2875C19.9042 4.47917 20 4.71667 20 5C20 5.28333 19.9042 5.52083 19.7125 5.7125C19.5208 5.90417 19.2833 6 19 6V19C19 19.55 18.8042 20.0208 18.4125 20.4125C18.0208 20.8042 17.55 21 17 21H7ZM7 6V19H17V6H7ZM9 16C9 16.2833 9.09583 16.5208 9.2875 16.7125C9.47917 16.9042 9.71667 17 10 17C10.2833 17 10.5208 16.9042 10.7125 16.7125C10.9042 16.5208 11 16.2833 11 16V9C11 8.71667 10.9042 8.47917 10.7125 8.2875C10.5208 8.09583 10.2833 8 10 8C9.71667 8 9.47917 8.09583 9.2875 8.2875C9.09583 8.47917 9 8.71667 9 9V16ZM13 16C13 16.2833 13.0958 16.5208 13.2875 16.7125C13.4792 16.9042 13.7167 17 14 17C14.2833 17 14.5208 16.9042 14.7125 16.7125C14.9042 16.5208 15 16.2833 15 16V9C15 8.71667 14.9042 8.47917 14.7125 8.2875C14.5208 8.09583 14.2833 8 14 8C13.7167 8 13.4792 8.09583 13.2875 8.2875C13.0958 8.47917 13 8.71667 13 9V16Z"/></svg>',
    edit: '<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 19H6.4L15.025 10.375L13.625 8.975L5 17.6V19ZM19.3 8.925L15.05 4.725L16.45 3.325C16.8333 2.94167 17.3042 2.75 17.8625 2.75C18.4208 2.75 18.8917 2.94167 19.275 3.325L20.675 4.725C21.0583 5.10833 21.2583 5.57083 21.275 6.1125C21.2917 6.65417 21.1083 7.11667 20.725 7.5L19.3 8.925ZM17.85 10.4L7.25 21H3V16.75L13.6 6.15L17.85 10.4Z"/></svg>'
};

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
          <span class="creator-pill creator-pill--${view.type}">${view.pillIcon}<span>${escapeHtml(view.pillLabel)}</span></span>
          <span class="creator-name">${escapeHtml(view.name)}</span>
        </span>
      </div>
      ${actionHtml}
    </div>`;
}

/**
 * Generates the HTML for the profile or mail link of the creator.
 * @param {{href: string, label: string, icon: string}} action - Link data.
 * @returns {string} HTML string of the link.
 */
function getCreatorActionTemplate(action) {
    return `<a class="creator-action" href="${escapeHtml(action.href)}">${action.icon}<span>${escapeHtml(action.label)}</span></a>`;
}

/**
 * Generates the HTML for the AI hint in the task detail header.
 * @param {string} icon - Inline SVG of the hint icon.
 * @returns {string} HTML string of the hint.
 */
function getAiBadgeTemplate(icon) {
    return `<span class="ai-badge">${icon}<span class="ai-badge-text">Ai-generated ticket</span></span>`;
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
      <button class="detail-close" onclick="closeTaskDetail()" aria-label="Close">${DETAIL_ICONS.close}</button>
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
      <button class="action-btn" onclick="deleteTask('${safeId}')">${DETAIL_ICONS.delete}<span>Delete</span></button>
      <div class="action-divider"></div>
      <button class="action-btn" onclick="editTask('${safeId}')">${DETAIL_ICONS.edit}<span>Edit</span></button>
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