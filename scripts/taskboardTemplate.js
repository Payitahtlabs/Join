/**
 * @category Board
 * @file taskboard_template.js
 * HTML templates for cards, detail view and edit form
 */

/** --- USER BADGE HELPERS --- **/

/**
 * Renders the initials badge of an assigned contact on a card.
 * @param {Object} u - Assigned contact with name, color and initials.
 * @param {number} index - Position in the row; earlier badges lie on top.
 * @returns {string} HTML string of the badge.
 */
function renderCardBadge(u, index) {
    const safeColor = sanitizeColor(u.color);
    return `<div class="user-badge" style="background-color:${safeColor};z-index:${10 - index};">
    ${escapeHtml(resolveUserInitials(u))}
  </div>`;
}

/**
 * Renders an assigned contact of the detail view with initials and name.
 * @param {Object} u - Assigned contact with id, name, color and initials.
 * @returns {string} HTML string of the row.
 */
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

/**
 * Renders the assigned contacts of a task, on cards shortened to a "+n" badge.
 * @param {Array|Object} users - Assigned contacts as stored on the task.
 * @param {number} [limit=4] - Most badges shown on a card.
 * @param {boolean} [isDetail=false] - Whether all contacts are listed with their names.
 * @returns {string} HTML string of the badges.
 */
function renderContactBadges(users, limit = 4, isDetail = false) {
    const list = ensureArray(users).filter((u) => u && typeof u === 'object');
    if (isDetail) return list.map(renderDetailBadge).join('');

    const visible = list.slice(0, limit);
    const remaining = list.length - visible.length;

    let html = visible.map(renderCardBadge).join('');

    if (remaining > 0) {
        html += `<div class="user-badge user-badge--more" style="z-index:1;">+${remaining}</div>`;
    }

    return html;
}

/** --- SUBTASK HELPERS --- **/

/**
 * Renders the subtasks of the detail view as rows with a checkbox.
 * @param {Array|Object} subtasksRaw - Subtasks as stored on the task.
 * @param {string} taskId - Escaped Firebase ID of the task.
 * @returns {string} HTML string of the rows, or a hint if there are none.
 */
function renderSubtaskItems(subtasksRaw, taskId) {
    const st = ensureArray(subtasksRaw);
    if (st.length === 0) return 'No subtasks';
    return st.map((s, i) => {
        const done = s?.completed || s?.done;
        const title = resolveSubtaskTitle(s, i);
        const checked = done ? ' checked' : '';
        return `<label class="subtask-row">
      <input type="checkbox" class="subtask-check"${checked} onchange="updateSubtaskStatus('${taskId}', ${i}, this.checked)"><span>${escapeHtml(title)}</span>
    </label>`;
    }).join('');
}

/** --- PROGRESS BAR HTML --- **/

/**
 * Renders the subtask progress of a card.
 * @param {Array|Object} subtasksRaw - Subtasks as stored on the task.
 * @returns {string} HTML string of the progress bar, empty without subtasks.
 */
function renderProgressBar(subtasksRaw) {
    const { done, total, percent } = getProgressData(subtasksRaw);
    if (total === 0) return '';
    const fillClass = done === total ? 'progress-fill progress-fill--complete' : 'progress-fill';
    return `<div class="progress-container">
    <div class="progress-bar"><div class="${fillClass}" style="width:${percent}%"></div></div>
    <span class="subtask-text">${done}/${total} Subtasks</span>
  </div>`;
}

/**
 * Renders the priority buttons of the edit form.
 * @param {string} currentPrio - Priority of the task.
 * @returns {string} HTML string of the three priority buttons.
 */
function renderPrioButtons(currentPrio) {
    return ['urgent', 'medium', 'low'].map((p) => {
        const active = currentPrio === p ? ' active' : '';
        const pressed = String(currentPrio === p);
        const label = p.charAt(0).toUpperCase() + p.slice(1);
        return `<button type="button" class="prio ${p}_btn${active}" data-prio="${p}" aria-pressed="${pressed}" onclick="setEditPriority('${p}')">
      ${label}<img src="../assets/icons/prio-${p}.svg" alt="">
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
            const arrow = targetIndex < currentIndex ? 'upward' : 'downward';
            const label = BOARD_STATUS_LABELS[s] || s;
            return `<button type="button" class="move-to-item" onclick="event.stopPropagation();moveTaskToStatus('${escapeHtml(id)}','${escapeHtml(s)}');closeAllMoveToMenus()">
        <span class="icon icon--arrow-${arrow}" aria-hidden="true"></span>${label}
      </button>`;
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

    return `<div class="card" tabindex="0" data-task="${safeId}" draggable="true" onclick="event.stopPropagation();openTaskDetail('${safeId}')" onkeydown="handleCardKeydown(event,'${safeId}')" ondragstart="event.dataTransfer.setData('text/plain','${safeId}')" style="position:relative;">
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
    <div class="card-move-to" onclick="event.stopPropagation()">
      <button type="button" class="move-to-btn" onclick="toggleMoveToMenu(event,'${safeId}')" aria-label="Move task" aria-expanded="false" aria-controls="move-to-menu-${safeId}">
        <span class="icon icon--swap" aria-hidden="true"></span>
      </button>
      <div class="move-to-menu" id="move-to-menu-${safeId}" popover="manual">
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
 * @param {{href: string, label: string, icon: string, kind: string}} action - Link data with icon name and link kind.
 * @returns {string} HTML string of the link.
 */
function getCreatorActionTemplate(action) {
    return `<a class="creator-action creator-action--${action.kind}" href="${escapeHtml(action.href)}"><span class="icon icon--${action.icon} creator-action-icon" aria-hidden="true"></span><span class="creator-action-label">${escapeHtml(action.label)}</span></a>`;
}

/**
 * Generates the HTML for the mail link of an external creator on its own line.
 * @param {{href: string, label: string, icon: string, kind: string}} action - Link data with icon name and link kind.
 * @returns {string} HTML string of the line with the link.
 */
function getCreatorMailTemplate(action) {
    return `<div class="creator-mail">${getCreatorActionTemplate(action)}</div>`;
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
    <button type="button" class="detail-close" onclick="closeTaskDetail()" aria-label="Close"><span class="icon icon--close" aria-hidden="true"></span></button>
    <div class="detail-header">
      <div class="detail-header-tags">
        <div class="badge ${catClass}">${escapeHtml(catText)}</div>
        ${parts.aiBadgeHtml}
      </div>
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
 * @param {Object} task - Task to edit.
 * @param {string} id - Firebase ID of the task.
 * @returns {string} HTML string of the edit form.
 */
function getEditTaskTemplate(task, id) {
    const curr = (task.priority || 'low').toLowerCase();
    const safeId = escapeHtml(id);
    return `<div class="edit-form">
    <button type="button" class="detail-close" onclick="closeTaskDetail()" aria-label="Close"><span class="icon icon--close" aria-hidden="true"></span></button>
    <div class="edit-fields">
      <div class="left_row">
        <label for="edit-title">Title</label>
        <div class="left_single_row"><input id="edit-title" type="text" placeholder="Enter a title" aria-describedby="edit-title-error" autocomplete="off" maxlength="120" required value="${escapeHtml(task.title || '')}"></div>
        <small id="edit-title-error" class="error_text">This field is required</small>
      </div>
      <div class="left_row">
        <label for="edit-description">Description</label>
        <div class="left_single_row description_box"><textarea id="edit-description" placeholder="Enter a Description" autocomplete="off" maxlength="2000">${escapeHtml(task.description || '')}</textarea></div>
      </div>
      <div class="left_row date_field">
        <label for="edit-date">Due date</label>
        <div class="left_single_row"><input id="edit-date" type="date" aria-describedby="edit-date-error" autocomplete="off" required value="${escapeHtml(task.dueDate || '')}"></div>
        <small id="edit-date-error" class="error_text">This field is required</small>
      </div>
      <div class="settings_block">
        <span class="form_label" id="edit-priority-label">Priority</span>
        <div class="priority_row" role="group" aria-labelledby="edit-priority-label">${renderPrioButtons(curr)}</div>
      </div>
      <div class="settings_block">
        <label for="edit-assigned-search">Assigned to</label>
        <div class="select_native" id="edit-assigned-select" role="combobox" aria-expanded="false" aria-controls="edit-contact-list">
          <div class="selector_input"><input type="text" id="edit-assigned-search" placeholder="Select contacts to assign" autocomplete="off"><span class="selector_arrow" aria-hidden="true"></span></div>
          <div class="selector_dropdown" id="edit-contact-list" role="listbox"></div>
        </div>
        <div id="edit-assigned-badges" class="assigned_avatars"></div>
      </div>
      <div class="settings_block">
        <label for="edit-subtask-input">Subtasks</label>
        <div class="subtask_input">
          <input id="edit-subtask-input" type="text" placeholder="Add new subtask" autocomplete="off" maxlength="120">
          <div class="subtask_actions">
            <button type="button" id="edit-subtask-clear" aria-label="Clear subtask"><span class="form_icon form_icon--close" aria-hidden="true"></span></button>
            <div class="separator"></div>
            <button type="button" id="edit-subtask-add" aria-label="Add subtask"><span class="form_icon form_icon--check" aria-hidden="true"></span></button>
          </div>
        </div>
        <ul id="edit-subtask-list" class="subtask_list"></ul>
      </div>
    </div>
    <div class="edit-footer">
      <button type="button" class="create_btn" onclick="saveTaskEdit('${safeId}')">Ok<span class="form_icon form_icon--check" aria-hidden="true"></span></button>
    </div>
  </div>`;
}
