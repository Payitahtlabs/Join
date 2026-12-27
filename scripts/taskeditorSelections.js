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
 * Creates the avatar that shows how many selected contacts are not displayed.
 *
 * @param {number} remaining - Number of hidden contacts.
 * @returns {HTMLDivElement} Avatar element with the text "+<remaining>".
 */
function createMoreAvatar(remaining) {
    const more = document.createElement("div");
    more.className = "dropdown_avatar";
    more.textContent = `+${remaining}`;
    return more;
}

/**
 * Updates the assigned avatars display.
 * Creates and renders avatar elements for all currently selected contacts.
 *
 * @returns {void}
 */
function updateAssignedAvatars() {
    const container = document.getElementById("assignedAvatars");
    const checked = Array.from(getCheckedAssignedContacts());
    const MAX_VISIBLE = 5;
    const remaining = checked.length - MAX_VISIBLE;
    container.innerHTML = "";
    checked.slice(0, MAX_VISIBLE).forEach(cb => {
        container.appendChild(createAvatar(cb));
    });
    if (remaining > 0) container.appendChild(createMoreAvatar(remaining));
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
