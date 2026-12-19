// ERROR-MESSAGES

/** IDs of all inputs that must be filled before a task can be created. @type {string[]} */
const REQUIRED_INPUT_IDS = ["titleInput", "dateInput", "categoryInput"];

/**
 * Removes the error of a required input as soon as it is filled.
 * Errors appear only when the form is submitted.
 *
 * @returns {void}
 */
function setupRequiredFields() {
    getRequiredInputs().forEach(input => {
        input.addEventListener("input", () => {
            if (isInputFilled(input)) setRequiredError(input, false);
        });
    });
}

/**
 * Returns the required inputs of the task form in visual order.
 *
 * @returns {HTMLInputElement[]} Required inputs.
 */
function getRequiredInputs() {
    return REQUIRED_INPUT_IDS.map(id => document.getElementById(id));
}

/**
 * Checks whether an input contains more than whitespace.
 *
 * @param {HTMLInputElement} input - Input element to check.
 * @returns {boolean} True if the input is filled.
 */
function isInputFilled(input) {
    return input.value.trim() !== "";
}

/**
 * Shows or hides the error text and the invalid state of a required input.
 *
 * @param {HTMLInputElement} input - Input element the error belongs to.
 * @param {boolean} hasError - Target state of the error.
 * @returns {void}
 */
function setRequiredError(input, hasError) {
    input.closest(".left_row, .settings_block").classList.toggle("has-error", hasError);
    input.setAttribute("aria-invalid", String(hasError));
}

// PRIORITY-BUTTONS

/**
 * Initializes the priority button group behavior.
 * Ensures that only one priority button can be active at a time
 * by removing the active class from all buttons and applying it
 * to the button that was clicked.
 *
 * @returns {void}
 */
function prioBtnActiveToggle() {
    let prioButtons = document.querySelectorAll("#priorityRow .prio");
    prioButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            prioButtons.forEach(b => setPrioActive(b, b === btn));
        });
    });
}

// DATABASE

/**
 * Retrieves the currently selected priority value.
 * If no priority button is active, the default value "medium" is returned.
 *
 * @returns {string} Active priority value ("urgent" | "medium" | "low").
 */
function getActivePriority() {
    let activeBtn = document.querySelector("#priorityRow .prio.active");
    return activeBtn ? activeBtn.dataset.prio : "medium";
}

/**
 * Retrieves all currently selected assigned contacts from the dropdown.
 *
 * @returns {{id: string, name: string}[]} Array of assigned contact objects containing ID and name.
 */
function getAssignedContacts() {
    let checked = document.querySelectorAll(
        "#assignedDropdown input[type='checkbox']:checked"
    );

    return Array.from(checked).map(cb => ({
        id: cb.dataset.contactid,
        name: cb.dataset.contactname
    }));
}

/**
 * Builds the creator entry for a new task from the signed-in user.
 * Guests are stored as internal creator "Guest", members with their profile name and email.
 *
 * @param {firebase.User | null} user - Signed-in Firebase user.
 * @returns {Promise<{type: string, name: string, email?: string, uid: string} | null>} Creator entry or null without a user.
 */
async function buildTaskCreator(user) {
    if (!user) return null;
    if (user.isAnonymous) return { type: "intern", name: "Guest", uid: user.uid };
    let profile = await fetchUserProfile(user.uid);
    return {
        type: "intern",
        name: profile?.name || "User",
        email: profile?.email || user.email || "",
        uid: user.uid
    };
}

/**
 * Saves a task object to Firebase Realtime Database.
 * Adds the creator of the signed-in user before storing.
 *
 * @param {Object} task - Task object that should be stored in the database.
 * @returns {Promise<void>} Promise resolving once the task has been stored successfully.
 */
async function saveTaskToFirebase(task) {
    let user = firebase.auth().currentUser;
    if (typeof window.waitForFirebaseAuthReady === "function") {
        user = await window.waitForFirebaseAuthReady();
    }
    let creator = await buildTaskCreator(user);
    let taskRef = firebase.database().ref("tasks").push();
    await taskRef.set({ ...task, creator });
}

/**
 * Initializes the "Create Task" button behavior.
 * Attaches a click handler that validates the form and triggers task creation.
 *
 * @returns {void}
 */
function setupCreateTaskButton() {
    let btn = document.querySelector(".footer_actions .create_btn");
    let form = document.getElementById("taskForm");

    btn.addEventListener("click", e => handleCreateTaskClick(e, form));
}

/**
 * Handles the create-task button click event.
 * Validates the form and triggers saving the task to the database.
 *
 * @param {Event} e - Click event triggered by the create button.
 * @param {HTMLFormElement} form - Task form element that will be validated.
 * @returns {void}
 */
function handleCreateTaskClick(e, form) {
    e.preventDefault();

    let valid = validateTaskForm();
    if (!valid) return showFirstInvalidField();

    commitPendingSubtasks();
    let task = buildTaskObject();
    let btn = e.currentTarget;

    btn.disabled = true;
    saveTaskToFirebase(task).then(
        () => handleTaskCreatedSuccess(btn),
        error => handleTaskSaveError(error, btn)
    );
}

/**
 * Focuses the first invalid field and scrolls it into view with its label and error text.
 *
 * @returns {void}
 */
function showFirstInvalidField() {
    let field = document.querySelector(".has-error input");
    if (!field) return;

    field.focus({ preventScroll: true });
    field.closest(".has-error").scrollIntoView({ block: "nearest" });
}

/**
 * Blocks past dates in the calendar from the start, refreshed on every focus so the limit survives midnight.
 *
 * @returns {void}
 */
function setupDateLimit() {
    let dateInput = document.getElementById("dateInput");
    let updateLimit = () => { dateInput.min = getLocalToday(); };

    updateLimit();
    dateInput.addEventListener("focus", updateLimit);
}

/**
 * Returns the current day in the time zone of the user.
 *
 * @returns {string} Date as YYYY-MM-DD.
 */
function getLocalToday() {
    let now = new Date();
    let month = String(now.getMonth() + 1).padStart(2, "0");
    let day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Builds the task object from the current form values.
 * Collects all relevant input fields and generates a structured
 * task object ready for database storage.
 *
 * @returns {Object} Task data object containing title, description, date, priority, category, assigned contacts, and subtasks.
 */
function buildTaskObject() {
    return {
        title: document.getElementById("titleInput").value.trim(),
        description: document.getElementById("descriptionBox").value.trim(),
        dueDate: document.getElementById("dateInput").value.trim(),
        priority: getActivePriority(),
        category: document.getElementById("categoryInput")?.dataset.value || "",
        assignedTo: getAssignedContacts(),
        subtasks: getSubtasks(),
        status: DEFAULT_BOARD_STATUS,
        createdAt: Date.now()
    };
}

/**
 * Handles the successful task creation on the add task page.
 * Create Task stays locked until the board opens, so a second click saves nothing.
 *
 * @returns {void}
 */
function handleTaskCreatedSuccess() {
    closeAddTaskModal();
    showToast("Task added to board", { icon: true, slide: true, duration: 0 });
    redirectToBoardAfterDelay();
}

/**
 * Opens the task board once the success message has been visible long enough.
 *
 * @returns {void}
 */
function redirectToBoardAfterDelay() {
    setTimeout(() => {
        window.location.href = "./taskboard.html";
    }, getToastSuccessDuration());
}

/**
 * Tells the user that the task was not saved and unlocks Create Task again.
 *
 * @param {Error} error - Error object returned by Firebase.
 * @param {HTMLButtonElement} createButton - Create Task button, locked while saving.
 * @returns {void}
 */
function handleTaskSaveError(error, createButton) {
    console.error("Firebase error:", error);
    showErrorToast("Task could not be saved");
    createButton.disabled = false;
}

// MODAL

/**
 * Opens the "Add Task" modal and triggers the opening animation.
 * Clears any pending close timeout and updates the accessibility state.
 *
 * @returns {void}
 */
function openAddTaskModal() {
    let modal = document.getElementById("addTaskModal");
    if (!modal) return;

    if (modal._closeTimeout) {
        clearTimeout(modal._closeTimeout);
        modal._closeTimeout = null;
    }

    modal.classList.remove("hidden");
    requestAnimationFrame(() => modal.classList.add("is-open"));
    modal.setAttribute("aria-hidden", "false");
}

/**
 * Closes the "Add Task" modal with an animation.
 * The modal is hidden after the transition completes
 * and the accessibility state is updated.
 *
 * @returns {void}
 */
function closeAddTaskModal() {
    let modal = document.getElementById("addTaskModal");
    if (!modal) return;

    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    if (modal._closeTimeout) {
        clearTimeout(modal._closeTimeout);
    }

    modal._closeTimeout = setTimeout(() => {
        modal.classList.add("hidden");
        modal._closeTimeout = null;
    }, 600);
}

/**
 * Initializes modal control listeners.
 * Adds click handlers for the close button and modal backdrop.
 *
 * @returns {void}
 */
function setupModalControls() {
    document.querySelector(".modal_close")?.addEventListener("click", closeAddTaskModal);
    document.querySelector(".modal_backdrop")?.addEventListener("click", closeAddTaskModal);
}

// INIT

/**
 * Initializes the entire Task Editor page.
 * Sets up all UI components, dropdowns, event listeners,
 * and loads required data sources.
 *
 * @returns {void}
 */
function loadTaskEditorPage() {
    setupRequiredFields();
    setupDateLimit();
    prioBtnActiveToggle();
    setupAssignedSearch();
    renderCategoryOptions();
    setupCategoryDropdown();
    setupDropdownScrollClose();
    setupSelectFieldEvents();
    setupSubtasks();
    setupCreateTaskButton();
    setupClearButton();
    setupModalControls();

    loadContacts();
}

/**
 * Initializes the Task Editor once.
 * Prevents multiple initializations of the editor logic.
 *
 * @returns {void}
 */
let taskEditorInitialized = false;
function initTaskEditor() {
    if (taskEditorInitialized) return;
    loadTaskEditorPage();
    taskEditorInitialized = true;
}

/**
 * Determines whether the Task Editor should initialize automatically
 * based on the current page URL.
 *
 * @returns {boolean} True if the editor should be initialized on this page.
 */
function shouldInitTaskEditorOnLoad() {
    return window.location.pathname.toLowerCase().includes("task-editor.html");
}

/**
 * Validates all required inputs and shows the errors of the empty ones.
 *
 * @returns {boolean} True if every required input is filled.
 */
function validateTaskForm() {
    let inputs = getRequiredInputs();
    inputs.forEach(input => setRequiredError(input, !isInputFilled(input)));
    return inputs.every(isInputFilled);
}

/**
 * Runs the Task Editor initialization after the DOM has fully loaded.
 */
document.addEventListener("DOMContentLoaded", () => {
    if (shouldInitTaskEditorOnLoad()) {
        initTaskEditor();
    }
});
