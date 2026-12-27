// Category

/**
 * Fills the category dropdown with one item per task category.
 * If the dropdown is not present, the function exits silently.
 *
 * @returns {void}
 */
function renderCategoryOptions() {
    const dropdown = document.getElementById("categoryDropdown");
    if (!dropdown) return;

    dropdown.replaceChildren(...TASK_CATEGORIES.map(createCategoryOption));
}

/**
 * Creates one dropdown item for a task category.
 *
 * @param {string} category - Category ID.
 * @returns {HTMLLabelElement} Dropdown item with the category label.
 */
function createCategoryOption(category) {
    const item = document.createElement("label");
    item.className = "dropdown_item";
    item.dataset.value = category;
    item.setAttribute("role", "option");
    item.textContent = TASK_CATEGORY_LABELS[category];
    return item;
}

/**
 * Binds one category item: keeps the input focused and selects the category on click.
 *
 * @param {HTMLElement} item - Dropdown item of one category.
 * @param {HTMLInputElement} input - Category input field.
 * @param {HTMLElement} dropdown - Category dropdown element.
 * @returns {void}
 */
function bindCategoryOption(item, input, dropdown) {
    item.addEventListener("mousedown", (e) => e.preventDefault());
    item.addEventListener("click", (e) => {
        e.stopPropagation();
        selectCategory(item, input, dropdown);
    });
}

/**
 * Initializes the category dropdown behavior.
 * Sets up toggling, category selection, and closing the dropdown on outside clicks.
 *
 * @returns {void}
 */
function setupCategoryDropdown() {
    const wrapper = document.getElementById("categorySelectWrapper");
    const input = document.getElementById("categoryInput");
    const dropdown = document.getElementById("categoryDropdown");
    if (!wrapper || !input || !dropdown) return;
    wrapper.addEventListener("click", () => toggleCategoryDropdown(wrapper, dropdown));
    dropdown.querySelectorAll(".dropdown_item")
        .forEach(item => bindCategoryOption(item, input, dropdown));
    document.addEventListener("click", e => handleCategoryOutsideClick(e, wrapper, dropdown));
}

/**
 * Opens the category dropdown.
 *
 * @param {HTMLElement} dropdown - Dropdown element that should be opened.
 * @returns {void}
 */
function openCategoryDropdown(dropdown) {
    setDropdownOpen(dropdown.closest(".select_native"), dropdown, true);
}

/**
 * Selects a category from the dropdown and updates the input field.
 * After selection, the dropdown is closed.
 *
 * @param {HTMLElement} item - Dropdown item representing the selected category.
 * @param {HTMLInputElement} input - Input element displaying the selected category.
 * @param {HTMLElement} dropdown - Dropdown element that will be closed.
 * @returns {void}
 */
function selectCategory(item, input, dropdown) {
    input.value = item.textContent;
    input.dataset.value = item.dataset.value;

    setRequiredError(input, false);
    setDropdownOpen(dropdown.closest(".select_native"), dropdown, false);
}

/**
 * Handles closing the category dropdown when a click occurs outside the wrapper.
 *
 * @param {MouseEvent} e - Click event triggered on the document.
 * @param {HTMLElement} wrapper - Wrapper element containing the dropdown.
 * @param {HTMLElement} dropdown - Dropdown element that should be closed.
 * @returns {void}
 */
function handleCategoryOutsideClick(e, wrapper, dropdown) {
    if (!wrapper.contains(e.target)) setDropdownOpen(wrapper, dropdown, false);
}

/**
 * Toggles the visibility state of the category dropdown.
 *
 * @param {HTMLElement} wrapper - Wrapper element controlling the dropdown state.
 * @param {HTMLElement} dropdown - Dropdown element whose visibility is toggled.
 * @returns {void}
 */
function toggleCategoryDropdown(wrapper, dropdown) {
    setDropdownOpen(wrapper, dropdown, !dropdown.classList.contains("open"));
}

/**
 * Opens or closes a select dropdown. Closing the contact dropdown also clears its search.
 * On the add task page the list is a popover, so the window bounds it;
 * in the board dialog it is anchored inside the dialog, so the dialog bounds it.
 *
 * @param {HTMLElement} wrapper - Select wrapper containing the input and the dropdown.
 * @param {HTMLElement} dropdown - Dropdown element to open or close.
 * @param {boolean} isOpen - Target state of the dropdown.
 * @returns {void}
 */
function setDropdownOpen(wrapper, dropdown, isOpen) {
    dropdown.classList.toggle("open", isOpen);
    wrapper.classList.toggle("open", isOpen);
    if (wrapper.hasAttribute("aria-expanded")) wrapper.setAttribute("aria-expanded", String(isOpen));
    if (!isOpen && wrapper.id === "assignedSelect") resetAssignedSearch();
    if (!dropdown.popover) return;
    if (isOpen) wrapper.scrollIntoView({ block: "nearest" });
    dropdown.togglePopover(isOpen);
}

/**
 * Closes popover dropdowns while scrolling as soon as their field is covered.
 *
 * @returns {void}
 */
function setupDropdownScrollClose() {
    document.addEventListener("scroll", closeCoveredDropdowns, { capture: true, passive: true });
}

/**
 * Lets Escape close an open select dropdown of the add task form before any layer behind it,
 * and keeps the text cursor in a select field when its arrow is pressed.
 *
 * @returns {void}
 */
function setupSelectFieldEvents() {
    document.addEventListener("keydown", closeOpenDropdownOnEscape, true);
    document.addEventListener("mousedown", focusFieldOfPressedArrow);
}

/**
 * Moves focus into the field of a pressed select arrow instead of dropping it.
 *
 * @param {MouseEvent} event - Mousedown event triggered on the document.
 * @returns {void}
 */
function focusFieldOfPressedArrow(event) {
    const arrow = event.target.closest(".selector_arrow");
    if (!arrow) return;
    event.preventDefault();
    arrow.closest(".selector_input").querySelector("input").focus();
}

/**
 * Closes the open select dropdown of the add task form on Escape and returns focus to its field.
 * The event is marked as handled, so the dialog around the form stays open.
 *
 * @param {KeyboardEvent} event - Keydown event triggered on the document.
 * @returns {void}
 */
function closeOpenDropdownOnEscape(event) {
    const wrapper = document.querySelector("#assignedSelect.open, #categorySelectWrapper.open");
    if (event.key !== "Escape" || !wrapper) return;
    event.preventDefault();
    setDropdownOpen(wrapper, wrapper.querySelector(".selector_dropdown"), false);
    wrapper.querySelector(".selector_input input").focus();
}

/**
 * Closes every open popover dropdown whose field is no longer fully visible.
 *
 * @returns {void}
 */
function closeCoveredDropdowns() {
    document.querySelectorAll(".selector_dropdown:popover-open").forEach((dropdown) => {
        const wrapper = dropdown.closest(".select_native");
        if (isFieldCovered(wrapper, dropdown)) setDropdownOpen(wrapper, dropdown, false);
    });
}

/**
 * Checks whether the top or bottom edge of a select field is hidden behind another element.
 * The list itself is ignored, because it trails behind its field while scrolling.
 *
 * @param {HTMLElement} wrapper - Select wrapper containing the field.
 * @param {HTMLElement} dropdown - Dropdown element belonging to the field.
 * @returns {boolean} True if the field is at least partly covered.
 */
function isFieldCovered(wrapper, dropdown) {
    const field = wrapper.querySelector(".selector_input").getBoundingClientRect();
    const centerX = field.left + field.width / 2;
    return [field.top + 1, field.bottom - 1].some((edgeY) => {
        const layers = document.elementsFromPoint(centerX, edgeY);
        const topLayer = layers.find((element) => !dropdown.contains(element));
        return !wrapper.contains(topLayer ?? null);
    });
}

/**
 * Closes every select dropdown of the task editor.
 *
 * @returns {void}
 */
function closeTaskEditorDropdowns() {
    document.querySelectorAll(".select_native").forEach((wrapper) => {
        const dropdown = wrapper.querySelector(".selector_dropdown");
        if (dropdown) setDropdownOpen(wrapper, dropdown, false);
    });
}
