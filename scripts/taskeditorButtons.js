/**
 * Resets the entire task form.
 * Calls all helper functions responsible for clearing
 * individual parts of the form.
 *
 * @returns {void}
 */
function resetTaskForm() {
    resetBasicInputs();
    resetCategory();
    resetAssignedUsers();
    resetSubtasks();
    resetPriority();
    resetErrorStates();
}

/**
 * Clears basic text inputs such as title, date, and description.
 *
 * @returns {void}
 */
function resetBasicInputs() {
    document.getElementById("titleInput").value = "";
    document.getElementById("dateInput").value = "";
    document.getElementById("descriptionBox").value = "";
}

/**
 * Resets the selected category input field and removes
 * the stored dataset value.
 *
 * @returns {void}
 */
function resetCategory() {
    const categoryInput = document.getElementById("categoryInput");
    if (!categoryInput) return;

    categoryInput.value = "";
    categoryInput.dataset.value = "";
}

/**
 * Clears all assigned users and resets the assigned-user UI.
 * Unchecks all checkboxes and removes displayed avatar elements.
 *
 * @returns {void}
 */
function resetAssignedUsers() {
    resetAssignedSearch();

    document.querySelectorAll("#assignedDropdown input[type='checkbox']")
        .forEach(cb => cb.checked = false);
    document.querySelectorAll(".dropdown_item")
        .forEach(item => item.classList.remove("selected"));
    document.getElementById("assignedAvatars").innerHTML = "";
}

/**
 * Removes all subtasks and clears the subtask input field.
 *
 * @returns {void}
 */
function resetSubtasks() {
    document.getElementById("subtaskList").innerHTML = "";

    const subtaskInput = document.getElementById("subtaskInput");
    if (!subtaskInput) return;

    subtaskInput.value = "";
    subtaskInput.closest(".subtask_input")?.classList.remove("has-text");
}

/**
 * Resets the priority selection to the default value ("medium").
 *
 * @returns {void}
 */
function resetPriority() {
    const medium = document.querySelector('#priorityRow .prio[data-prio="medium"]');
    document.querySelectorAll("#priorityRow .prio").forEach(b => setPrioActive(b, b === medium));
}

/**
 * Marks a priority button as selected or not, visibly and for assistive technology.
 *
 * @param {HTMLElement} button - Priority button to update.
 * @param {boolean} isActive - Whether the button is the selected priority.
 * @returns {void}
 */
function setPrioActive(button, isActive) {
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
}

/**
 * Removes the error state of all required inputs.
 *
 * @returns {void}
 */
function resetErrorStates() {
    getRequiredInputs().forEach(input => setRequiredError(input, false));
}

/**
 * Initializes the clear button for the task editor.
 * On the page it resets the task form, in the board dialog it acts as Cancel and closes the dialog.
 *
 * @returns {void}
 */
function setupClearButton() {
    const btn = document.querySelector(".footer_actions .clear_btn");

    btn.addEventListener("click", (e) => {
        e.preventDefault();
        if (btn.closest("#addTaskModal")) closeAddTaskModal();
        else resetTaskForm();
    });
}