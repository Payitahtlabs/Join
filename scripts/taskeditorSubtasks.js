const SUBTASK_BULLET = "• ";

/**
 * Adds the subtask when Enter is pressed in the subtask input.
 *
 * @param {KeyboardEvent} e - Keydown event of the subtask input.
 * @param {HTMLInputElement} input - Subtask input field.
 * @param {HTMLElement} list - Container element for the subtask list.
 * @param {HTMLElement|null} wrapper - Wrapper element controlling the UI state.
 * @returns {void}
 */
function handleSubtaskInputKeydown(e, input, list, wrapper) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    handleAddSubtask(input, list, wrapper);
}

/**
 * Initializes all subtask-related UI interactions.
 * Handles adding, editing, clearing, and keyboard input
 * for the subtask input field and list.
 *
 * @returns {void}
 */
function setupSubtasks() {
    const input = document.getElementById("subtaskInput");
    const list = document.getElementById("subtaskList");
    const wrapper = input?.closest(".subtask_input");
    const addBtn = document.getElementById("subtaskAdd");
    const clearBtn = document.getElementById("subtaskClear");
    if (!input || !list) return;
    addBtn.addEventListener("click", () => handleAddSubtask(input, list, wrapper));
    clearBtn.addEventListener("click", () => clearSubtaskInput(input, wrapper));
    input.addEventListener("input", () => toggleSubtaskActions(input, wrapper));
    input.addEventListener("keydown", e => handleSubtaskInputKeydown(e, input, list, wrapper));
}

/**
 * Adds a new subtask item to the subtask list.
 * The subtask is created only if the input field contains text.
 *
 * @param {HTMLInputElement} input - Input element containing the subtask text.
 * @param {HTMLElement} list - Container element for the subtask list.
 * @param {HTMLElement|null} wrapper - Wrapper element controlling the UI state.
 * @returns {void}
 */
function handleAddSubtask(input, list, wrapper) {
    const value = input.value.trim();
    if (!value) return;

    const li = createSubtaskElement(value);
    list.appendChild(li);

    input.value = "";
    wrapper.classList.remove("has-text");
}

/**
 * Creates a list item element representing a subtask.
 * The element includes controls for editing and deleting the subtask.
 *
 * @param {string} value - Text content of the subtask.
 * @returns {HTMLLIElement} Generated subtask list item element.
 */
function createSubtaskElement(value) {
    const li = document.createElement("li");
    li.innerHTML = getSubtaskTemplate(value);

    li.querySelector(".delete_btn").addEventListener("click", () => li.remove());
    li.querySelector(".edit_btn").addEventListener("click", () => activateEditMode(li));
    li.querySelector(".done_btn").addEventListener("click", () => li.querySelector("input")?.blur());
    li.querySelector(".subtask_item_actions").addEventListener("mousedown", e => e.preventDefault());
    li.querySelector(".subtask_text").addEventListener("dblclick", () => activateEditMode(li));

    return li;
}

/**
 * Builds the content of a subtask list item: edit and delete, or delete and save while editing.
 *
 * @param {string} value - Text content of the subtask.
 * @returns {string} HTML string of the list item content.
 */
function getSubtaskTemplate(value) {
    return `
        <span class="subtask_text">${SUBTASK_BULLET}${escapeHtml(value)}</span>
        <div class="subtask_item_actions">
            <button type="button" class="edit_btn" aria-label="Edit subtask"><span class="form_icon form_icon--edit" aria-hidden="true"></span></button>
            <button type="button" class="delete_btn" aria-label="Delete subtask"><span class="form_icon form_icon--delete" aria-hidden="true"></span></button>
            <button type="button" class="done_btn" aria-label="Save subtask"><span class="form_icon form_icon--check" aria-hidden="true"></span></button>
            <span class="separator"></span>
        </div>
    `;
}

/**
 * Activates inline editing mode for a subtask list item.
 * Replaces the text content with an editable input field.
 *
 * @param {HTMLLIElement} li - Subtask list item element to edit.
 * @returns {void}
 */
function activateEditMode(li) {
    if (li.classList.contains("editing")) return;
    li.classList.add("editing");

    const span = li.querySelector(".subtask_text");
    const old = getSubtaskTitle(span);

    span.innerHTML = `<input class="subtask_edit_input" aria-label="Edit subtask" autocomplete="off" maxlength="120" value="${escapeHtml(old)}">`;

    const input = span.querySelector("input");
    input.focus();
    input.setSelectionRange(old.length, old.length);

    input.addEventListener("blur", () => finishSubtaskEdit(li, input));
    input.addEventListener("keydown", handleSubtaskEditKeydown);
}

/**
 * Saves the edited subtask on Enter and restores the old title on Escape.
 *
 * @param {KeyboardEvent} e - Key event of the subtask edit input.
 * @returns {void}
 */
function handleSubtaskEditKeydown(e) {
    if (e.key !== "Enter" && e.key !== "Escape") return;

    e.preventDefault();
    if (e.key === "Escape") e.target.value = e.target.defaultValue;
    e.target.blur();
}

/**
 * Finalizes editing of a subtask and updates its displayed text.
 * An emptied input keeps the previous title.
 *
 * @param {HTMLLIElement} li - Subtask list item element.
 * @param {HTMLInputElement} input - Input element used for editing.
 * @returns {void}
 */
function finishSubtaskEdit(li, input) {
    const span = li.querySelector(".subtask_text");
    span.textContent = SUBTASK_BULLET + (input.value.trim() || input.defaultValue);
    li.classList.remove("editing");
}

/**
 * Clears the subtask input field and resets the wrapper state.
 *
 * @param {HTMLInputElement} input - Subtask input element.
 * @param {HTMLElement|null} wrapper - Wrapper element controlling the UI state.
 * @returns {void}
 */
function clearSubtaskInput(input, wrapper) {
    input.value = "";
    wrapper.classList.remove("has-text");
}

/**
 * Toggles the visibility of subtask action controls.
 * The wrapper state changes depending on whether the input field contains text.
 *
 * @param {HTMLInputElement} input - Subtask input element.
 * @param {HTMLElement|null} wrapper - Wrapper element controlling the UI state.
 * @returns {void}
 */
function toggleSubtaskActions(input, wrapper) {
    wrapper.classList.toggle("has-text", input.value.trim().length > 0);
}

/**
 * Returns the title of a listed subtask without its bullet.
 *
 * @param {HTMLElement} span - Text element of the subtask list item.
 * @returns {string} Subtask title.
 */
function getSubtaskTitle(span) {
    return span.textContent.replace(SUBTASK_BULLET, "").trim();
}

/**
 * Takes over subtasks that are still being typed or edited.
 *
 * @returns {void}
 */
function commitPendingSubtasks() {
    const input = document.getElementById("subtaskInput");
    const list = document.getElementById("subtaskList");

    finishOpenSubtaskEdits(list);
    handleAddSubtask(input, list, input.closest(".subtask_input"));
}

/**
 * Finishes every subtask of a list that is still being edited.
 * Works without a blur event, so an edit field that never had the focus is saved too.
 *
 * @param {HTMLElement} list - Subtask list element.
 * @returns {void}
 */
function finishOpenSubtaskEdits(list) {
    list.querySelectorAll("li.editing").forEach(li => {
        const input = li.querySelector(".subtask_edit_input");
        if (input) finishSubtaskEdit(li, input);
    });
}

/**
 * Collects all subtasks currently listed in the editor.
 *
 * @returns {Array<{title: string, completed: boolean}>} Array of subtask objects containing title and completion state.
 */
function getSubtasks() {
    const items = document.querySelectorAll("#subtaskList .subtask_text");

    return Array.from(items).map(span => ({
        title: getSubtaskTitle(span),
        completed: false
    }));
}