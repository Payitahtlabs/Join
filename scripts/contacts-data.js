/**
 * @typedef {Object} Contact
 * @property {string} id - Contact id.
 * @property {string} name - Full name.
 * @property {string} email - Email address.
 * @property {string} phone - Phone number.
 * @property {string} [color] - Avatar color as hex value.
 * @property {number} [createdAt] - Creation time in milliseconds.
 */

/**
 * Contact values that may be incomplete, e.g. a raw database entry.
 * @typedef {Object} ContactData
 * @property {string} [id] - Contact id.
 * @property {string} [name] - Full name.
 * @property {string} [email] - Email address.
 * @property {string} [phone] - Phone number.
 * @property {string} [color] - Avatar color as hex value.
 * @property {number} [createdAt] - Creation time in milliseconds.
 */

const CONTACTS_CACHE_KEY = "join_contacts_cache_v1";

/**
 * Normalizes one cached contact item.
 * @param {ContactData} item - Cached contact item.
 * @returns {Contact} Normalized cached contact.
 * @category Contacts
 * @subcategory Data Handling
 */
function normalizeCachedContact(item) {
  return {
    id: item.id,
    name: item.name || "",
    email: item.email || "",
    phone: item.phone || "",
    color: item.color || "",
    createdAt: item.createdAt || 0,
  };
}

/**
 * Validates whether an unknown item can be treated as cached contact data.
 * @param {unknown} item - Candidate cache item.
 * @returns {boolean} True when item contains a string id.
 * @category Contacts
 * @subcategory Validation
 */
function isValidCachedContact(item) {
  return item && typeof item === "object" && typeof item.id === "string";
}

/**
 * Parses serialized contact cache into normalized list data.
 * @param {string} rawValue - Serialized cache string.
 * @returns {Array<Contact>} Parsed contacts.
 * @category Contacts
 * @subcategory Data Handling
 */
function parseContactsCache(rawValue) {
  const parsed = JSON.parse(rawValue);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isValidCachedContact).map(normalizeCachedContact);
}

/**
 * Reads cached contact list from localStorage.
 * @returns {Array<Contact>} Cached contacts.
 * @category Contacts
 * @subcategory Data Handling
 */
function readContactsCache() {
  try {
    const raw = localStorage.getItem(CONTACTS_CACHE_KEY);
    if (!raw) return [];
    return parseContactsCache(raw);
  } catch (error) {
    return [];
  }
}

/**
 * Writes contact list cache to localStorage.
 * @param {Array<Contact>} contacts - Contact list to cache.
 * @category Contacts
 * @subcategory Data Handling
 */
function writeContactsCache(contacts) {
  try {
    localStorage.setItem(
      CONTACTS_CACHE_KEY,
      JSON.stringify(Array.isArray(contacts) ? contacts : []),
    );
  } catch (error) {
    return;
  }
}

/**
 * Saves a new contact to the database.
 * @param {ContactData} contact - Contact data.
 * @returns {Promise<string>} Id of the new contact.
 * @throws {Error} If the database rejects the contact.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function saveContact(contact) {
  return (await db.ref("contacts").push(contact)).key;
}

/**
 * Updates an existing contact in the database.
 * @param {string} contactId - Contact id.
 * @param {ContactData} contact - Contact data.
 * @returns {Promise<void>} Resolves after update completes.
 * @throws {Error} If the database rejects the update.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function updateContact(contactId, contact) {
  if (!contactId) return;
  if (isSelfContactId(contactId)) {
    await updateOwnAccountContact(contactId, contact);
    return;
  }
  await db.ref(`contacts/${contactId}`).update(contact);
}

/**
 * Deletes a contact from the database.
 * @param {string} contactId - Contact id.
 * @returns {Promise<void>} Resolves after delete completes.
 * @throws {Error} If the database rejects the delete.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function deleteContact(contactId) {
  if (!contactId) return;
  if (isSelfContactId(contactId)) return;
  await cleanupDeletedContactAssignments(contactId);
  await db.ref(`contacts/${contactId}`).remove();
}

/**
 * Sorts contacts by name for stable list rendering.
 * @param {Array<Contact>} contacts - Contact list.
 * @returns {Array<Contact>} Sorted contacts.
 * @category Contacts
 * @subcategory UI & Init
 */
function sortContactsByName(contacts) {
  return [...contacts].sort((a, b) =>
    String(a?.name || "").localeCompare(String(b?.name || ""), "de", {
      sensitivity: "base",
    }),
  );
}

/**
 * Normalizes one contact map entry to render-safe fields.
 * @param {string} id - Contact id.
 * @param {ContactData} value - Raw contact value.
 * @returns {Contact} Normalized contact.
 * @category Contacts
 * @subcategory Data Handling
 */
function toNormalizedContact(id, value) {
  return {
    id,
    name: value?.name || "",
    email: value?.email || "",
    phone: value?.phone || "",
    color: value?.color || "",
    createdAt: value?.createdAt || 0,
  };
}

/**
 * Removes disallowed characters from an input and keeps the cursor position.
 * @param {HTMLInputElement} input - Input element to clean.
 * @param {RegExp} disallowed - Global pattern matching the characters to remove.
 * @returns {void}
 * @category Contacts
 * @subcategory UI & Validation
 */
function stripInputCharacters(input, disallowed) {
  const cursorPosition = input.selectionStart;
  const newValue = input.value.replace(disallowed, "");
  if (input.value === newValue) return;
  input.value = newValue;
  input.setSelectionRange(cursorPosition, cursorPosition);
}

/**
 * Initializes validation for the name input field.
 * Prevents entry of numbers and special characters; letters of any language, spaces, hyphens, apostrophes and dots stay.
 * @category Contacts
 * @subcategory UI & Validation
 */
function initNameValidation() {
  const nameInput =
    document.getElementById("name-input") ||
    document.querySelector('input[name="name"]');
  if (!nameInput) return;
  nameInput.addEventListener("input", (e) => stripInputCharacters(e.target, /[^\p{L}\p{M} '.\-]/gu));
}
document.addEventListener("DOMContentLoaded", initNameValidation);

/**
 * Initializes validation for the phone input field.
 * Prevents entry of non-numeric characters (except the plus sign) on all devices.
 * @category Contacts
 * @subcategory UI & Validation
 */
function initPhoneValidation() {
  const phoneInput =
    document.getElementById("phone-input") ||
    document.querySelector('input[name="phone"]');
  if (!phoneInput) return;
  phoneInput.addEventListener("input", (e) => stripInputCharacters(e.target, /[^0-9+]/g));
}

document.addEventListener("DOMContentLoaded", initPhoneValidation);
/**
 * Converts a contact map object into list form.
 * @param {Record<string, ContactData>} contactsMap - Contacts map.
 * @returns {Array<Contact>} Contact list.
 * @category Contacts
 * @subcategory Data Handling
 */
function mapContactsObjectToList(contactsMap) {
  return Object.entries(contactsMap || {}).map(([id, value]) =>
    toNormalizedContact(id, value),
  );
}

/**
 * Reads contacts from Firebase; without an answer the map is empty.
 * @returns {Promise<Record<string, ContactData>>} Contacts map.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function readContactsSource() {
  const contactsRef = db.ref("contacts");
  try {
    if (typeof window.waitForFirebaseAuthReady === "function") {
      await window.waitForFirebaseAuthReady();
    }
    const snapshot = await contactsRef.get();
    return snapshot.val() || {};
  } catch (error) {
    return {};
  }
}

/**
 * Fetches all contacts from Firebase.
 * @returns {Promise<Array<Contact>>} Contact list.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function fetchContacts() {
  const contacts = await readContactsSource();
  const normalizedContacts = mapContactsObjectToList(contacts);
  const ownAccountContact = await fetchOwnAccountContact();
  const mergedContacts = mergeOwnAccountContact(
    normalizedContacts,
    ownAccountContact,
  );
  const sortedContacts = sortContactsByName(mergedContacts);
  writeContactsCache(sortedContacts);
  return sortedContacts;
}
