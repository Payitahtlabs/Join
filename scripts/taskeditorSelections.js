// CONTACTS

/**
 * Loads contacts from the database and initializes the contact dropdown.
 * Fetches contact records and renders them inside the dropdown while also
 * setting up the required interaction listeners.
 *
 * @returns {void}
 */
function loadContacts() {
    const { dropdown, searchInput } = getContactElements();
    if (!dropdown || !searchInput) return;

    fetchContacts().then(contactsMap => {
        renderContacts(contactsMap, dropdown);
    });

    setupContactDropdownListeners(dropdown);
}

/**
 * Retrieves the DOM elements used by the assigned contacts dropdown.
 *
 * @returns {{dropdown: HTMLElement|null, searchInput: HTMLInputElement|null}} Object containing the dropdown and search input elements.
 */
function getContactElements() {
    return {
        dropdown: document.getElementById("assignedDropdown"),
        searchInput: document.getElementById("assignedSearch")
    };
}

/**
 * Fetches contacts from Firebase and merges the signed-in account as selectable contact.
 *
 * @returns {Promise<Record<string, Object>>} Promise resolving with a contacts map.
 */
async function fetchContacts() {
    if (typeof window.waitForFirebaseAuthReady === "function") await window.waitForFirebaseAuthReady();
    const snapshot = await firebase.database().ref("contacts").once("value");
    const contactsMap = snapshot.val() || {};
    const ownAccountContact = await fetchOwnAccountContactForAssigned();
    if (!ownAccountContact) return contactsMap;
    return {
        ...contactsMap,
        [ownAccountContact.id]: ownAccountContact
    };
}

/**
 * Builds the signed-in account as a selectable contact entry.
 *
 * @returns {Promise<{id: string, name: string, email: string, color: string}|null>} Own-account contact or null.
 */
async function fetchOwnAccountContactForAssigned() {
    if (!window?.userContext?.getActiveUserProfile) return null;
    const profile = await window.userContext.getActiveUserProfile();
    if (!profile?.id) return null;

    const displayName = String(profile.name || profile.email?.split("@")[0] || "User").trim();
    if (!displayName) return null;

    return {
        id: `self_${profile.id}`,
        name: displayName,
        email: String(profile.email || ""),
        color: profile.color || getAvatarColorFromName(displayName)
    };
}

/**
 * Renders the contact list inside the dropdown container.
 * Iterates over all contact entries from the map and
 * generates a dropdown item for each contact.
 *
 * @param {Record<string, Object>} contactsMap - Contact records keyed by id.
 * @param {HTMLElement} dropdown - Dropdown container element where contacts will be rendered.
 * @returns {void}
 */
function renderContacts(contactsMap, dropdown) {
    dropdown.innerHTML = "";
    const sortedEntries = getSortedAssignedContactEntries(contactsMap);
    sortedEntries.forEach(([contactId, contact]) => {
        const label = createContactLabel(contactId, contact);
        if (!label) return;
        dropdown.appendChild(label);
    });
}

/**
 * Sorts assigned contact entries with own account first and remaining contacts alphabetically.
 *
 * @param {Record<string, Object>} contactsMap - Contact records keyed by id.
 * @returns {Array<[string, Object]>} Sorted contact entries.
 */
function getSortedAssignedContactEntries(contactsMap) {
    const entries = Object.entries(contactsMap || {});
    return entries.sort(([leftId, leftContact], [rightId, rightContact]) => {
        const leftIsOwn = String(leftId || "").startsWith("self_");
        const rightIsOwn = String(rightId || "").startsWith("self_");
        if (leftIsOwn !== rightIsOwn) return leftIsOwn ? -1 : 1;

        const leftName = String(leftContact?.name || leftContact?.email || "").trim();
        const rightName = String(rightContact?.name || rightContact?.email || "").trim();
        return leftName.localeCompare(rightName, "de", { sensitivity: "base" });
    });
}

/**
 * Creates a dropdown label element representing a single contact.
 *
 * @param {string} contactId - Contact id.
 * @param {Object} contact - Contact record.
 * @returns {HTMLLabelElement|null} Generated label element for the dropdown entry.
 */
function createContactLabel(contactId, contact) {
    const contactName = String(contact?.name || contact?.email || "").trim();
    if (!contactName) return null;
    const displayName = formatAssignedContactDisplayName(contactId, contactName);
    const initials = getInitials(contactName);
    const color = contact.color || getAvatarColorFromName(contactName);

    const label = document.createElement("label");
    label.className = "dropdown_item";
    label.dataset.contactname = contactName.toLowerCase();
    label.innerHTML = buildContactTemplate(contactId, contactName, displayName, color, initials);

    return label;
}

/**
 * Returns the display label for an assigned contact entry.
 *
 * @param {string} contactId - Contact id.
 * @param {string} contactName - Contact name.
 * @returns {string} Display name with own-account badge text when applicable.
 */
function formatAssignedContactDisplayName(contactId, contactName) {
    return String(contactId || "").startsWith("self_") ? `${contactName} (You)` : contactName;
}

/**
 * Generates initials from a full name string.
 *
 * @param {string} name - Full name of the contact.
 * @returns {string} Uppercase initials with a maximum length of two characters.
 */
function getInitials(name) {
    return name.split(" ")
        .map(n => n[0])
        .join("")
        .substring(0, 2)
        .toUpperCase();
}

/**
 * Builds the HTML template string for a contact dropdown entry.
 *
 * @param {string} id - Unique contact ID.
 * @param {string} name - Name of the contact.
 * @param {string} displayName - Display name used in the dropdown UI.
 * @param {string} color - Avatar background color.
 * @param {string} initials - Generated initials displayed in the avatar.
 * @returns {string} HTML template string representing the dropdown item.
 */
function buildContactTemplate(id, name, displayName, color, initials) {
    const safeColor = sanitizeColor(color);
    return `
        <div class="dropdown_avatar" style="background-color:${safeColor};">${escapeHtml(initials)}</div>
        <span>${escapeHtml(displayName)}</span>
        <input type="checkbox"
            data-contactid="${escapeHtml(id)}"
            data-contactname="${escapeHtml(name)}"
            data-color="${safeColor}">
    `;
}

/**
 * Keeps the selected state and the avatars in sync with the checkboxes of the contact dropdown.
 *
 * @param {HTMLElement} dropdown - Dropdown container element.
 * @returns {void}
 */
function setupContactDropdownListeners(dropdown) {
    dropdown.addEventListener("change", e => {
        const item = e.target.closest(".dropdown_item");
        if (!item) return;
        item.classList.toggle("selected", e.target.checked);
        updateAssignedAvatars();
    });
}

// ASSIGNED AVATARS

/**
 * Updates the assigned avatars display.
 * Creates and renders avatar elements for all currently selected contacts.
 *
 * @returns {void}
 */
function updateAssignedAvatars() {
    const container = document.getElementById("assignedAvatars");
    const checked = Array.from(getCheckedAssignedContacts());

    container.innerHTML = "";

    const MAX_VISIBLE = 5;

    checked.slice(0, MAX_VISIBLE).forEach(cb => {
        container.appendChild(createAvatar(cb));
    });

    const remaining = checked.length - MAX_VISIBLE;

    if (remaining > 0) {
        const more = document.createElement("div");
        more.className = "dropdown_avatar";
        more.textContent = `+${remaining}`;

        container.appendChild(more);
    }
}

/**
 * Retrieves all selected assigned contact checkboxes from the dropdown.
 *
 * @returns {NodeListOf<HTMLInputElement>} List of checked checkbox elements.
 */
function getCheckedAssignedContacts() {
    return document.querySelectorAll(
        "#assignedDropdown input[type='checkbox']:checked"
    );
}

/**
 * Creates an avatar element representing an assigned contact.
 *
 * @param {HTMLInputElement} cb - Checkbox element containing user dataset information.
 * @returns {HTMLDivElement} Generated avatar element.
 */
function createAvatar(cb) {
    const name = cb.dataset.contactname;
    const initials = getInitials(name);
    const color = cb.dataset.color || getAvatarColorFromName(name);

    const avatar = document.createElement("div");
    avatar.className = "dropdown_avatar";
    avatar.textContent = initials;
    avatar.style.backgroundColor = color;

    return avatar;
}

/**
 * Filters the contacts inside the assigned dropdown based on the search input value.
 *
 * @param {HTMLInputElement} searchInput - Input element used to filter contacts.
 * @param {HTMLElement} dropdown - Dropdown container containing the contact entries.
 * @returns {void}
 */
function filterAssignedContacts(searchInput, dropdown) {
    const value = searchInput.value.trim().toLowerCase();

    dropdown.querySelectorAll(".dropdown_item").forEach(item => {
        const name = item.dataset.contactname;
        item.style.display = value === "" || name.includes(value) ? "flex" : "none";
    });
}

/**
 * Clears the contact search, so the list shows every contact again.
 *
 * @returns {void}
 */
function resetAssignedSearch() {
    const { dropdown, searchInput } = getContactElements();
    searchInput.value = "";
    filterAssignedContacts(searchInput, dropdown);
}

/**
 * Initializes the assigned-user search dropdown behavior.
 * Handles dropdown toggling, outside-click closing and contact filtering.
 * A click into the field keeps the list open while a search text is present.
 *
 * @returns {void}
 */
function setupAssignedSearch() {
    const wrapper = document.getElementById("assignedSelect");
    const searchInput = document.getElementById("assignedSearch");
    const dropdown = document.getElementById("assignedDropdown");

    if (!searchInput || !dropdown) return;

    wrapper.addEventListener("click", (e) => {
        if (dropdown.contains(e.target) || (searchInput.value && !e.target.closest(".selector_arrow"))) return;
        toggleAssignedDropdown(wrapper, dropdown);
        searchInput.focus();
    });
    document.addEventListener("click", e => handleAssignedOutsideClick(e, wrapper, dropdown));
    searchInput.addEventListener("input", () => handleAssignedSearch(searchInput, dropdown));
}

/**
 * Filters the contacts while typing and opens the list if it is closed.
 *
 * @param {HTMLInputElement} searchInput - Input element used to filter contacts.
 * @param {HTMLElement} dropdown - Dropdown container containing the contact entries.
 * @returns {void}
 */
function handleAssignedSearch(searchInput, dropdown) {
    if (!dropdown.classList.contains("open")) openAssignedDropdown(dropdown);
    filterAssignedContacts(searchInput, dropdown);
}

/**
 * Opens the assigned-user dropdown.
 *
 * @param {HTMLElement} dropdown - Dropdown element that should be opened.
 * @returns {void}
 */
function openAssignedDropdown(dropdown) {
    setDropdownOpen(dropdown.closest(".select_native"), dropdown, true);
}

/**
 * Closes the assigned-user dropdown when a click occurs outside the wrapper.
 *
 * @param {MouseEvent} e - Click event triggered on the document.
 * @param {HTMLElement} wrapper - Wrapper element containing the dropdown.
 * @param {HTMLElement} dropdown - Dropdown element to close.
 * @returns {void}
 */
function handleAssignedOutsideClick(e, wrapper, dropdown) {
    if (!wrapper.contains(e.target)) setDropdownOpen(wrapper, dropdown, false);
}

/**
 * Toggles the visibility state of the assigned-user dropdown.
 *
 * @param {HTMLElement} wrapper - Wrapper element controlling the dropdown state.
 * @param {HTMLElement} dropdown - Dropdown element whose visibility is toggled.
 * @returns {void}
 */
function toggleAssignedDropdown(wrapper, dropdown) {
    setDropdownOpen(wrapper, dropdown, !dropdown.classList.contains("open"));
}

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
        .forEach(item => {

            item.addEventListener("mousedown", (e) => {
                e.preventDefault();
            });

            item.addEventListener("click", (e) => {
                e.stopPropagation();
                selectCategory(item, input, dropdown);
            });

        });

    document.addEventListener("click", e =>
        handleCategoryOutsideClick(e, wrapper, dropdown)
    );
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