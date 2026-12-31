/**
 * @category Board
 * @file task-creator.js
 * Decides how the creator and the AI hint of a task appear in the detail view.
 */

/**
 * @typedef {Object} TaskCreator
 * @property {string} type - "intern" for board users, "extern" for senders of request mails.
 * @property {string} name - Display name.
 * @property {string} [email] - Email address, missing for guests.
 * @property {string} [uid] - Firebase user id, only for board users.
 */

const CREATOR_PILL_LABELS = { intern: 'Member', extern: 'Extern' };
const CREATOR_PILL_ICONS = { intern: 'group', extern: 'language' };

/**
 * Finds the contact whose email matches, ignoring letter case.
 * @param {string} email - Email to look for.
 * @param {Object} contacts - Contacts keyed by id.
 * @returns {string} Contact id, or an empty string if none matches.
 */
function findContactIdByEmail(email, contacts) {
    const wanted = String(email || '').trim().toLowerCase();
    if (!wanted) return '';
    const match = Object.entries(contacts || {})
        .find(([, contact]) => String(contact?.email || '').trim().toLowerCase() === wanted);
    return match ? match[0] : '';
}

/**
 * Builds the profile link of an internal creator who is also a contact.
 * @param {TaskCreator} creator - Task creator.
 * @param {Object} contacts - Contacts keyed by id.
 * @returns {{href: string, label: string, icon: string, kind: string}|null} Link data with icon name, or null without matching contact.
 */
function buildProfileAction(creator, contacts) {
    const contactId = findContactIdByEmail(creator.email, contacts);
    if (!contactId) return null;
    return { href: `contacts.html?contact=${encodeURIComponent(contactId)}`, label: 'Profil', icon: 'person-outline', kind: 'profile' };
}

/**
 * Builds the mail link of an external creator, labelled with the address.
 * @param {TaskCreator} creator - Task creator.
 * @returns {{href: string, label: string, icon: string, kind: string}|null} Link data with icon name, or null without email.
 */
function buildEmailAction(creator) {
    const email = String(creator.email || '').trim();
    if (!email) return null;
    return { href: `mailto:${encodeURIComponent(email)}`, label: email, icon: 'attach-email', kind: 'email' };
}

/**
 * Builds the display data of a task creator.
 * @param {TaskCreator|null} creator - Task creator from the database.
 * @param {Object} contacts - Contacts keyed by id.
 * @returns {{type: string, pillLabel: string, pillIcon: string, name: string, action: Object|null}|null} View data with icon names, or null without creator.
 */
function buildCreatorView(creator, contacts) {
    if (!creator || !CREATOR_PILL_LABELS[creator.type]) return null;
    const isExtern = creator.type === 'extern';
    return {
        type: isExtern ? 'extern' : 'member',
        pillLabel: CREATOR_PILL_LABELS[creator.type],
        pillIcon: CREATOR_PILL_ICONS[creator.type],
        name: String(creator.name || creator.email || '').trim(),
        action: isExtern ? buildEmailAction(creator) : buildProfileAction(creator, contacts)
    };
}

/**
 * Renders the link next to the creator: profile link, or mail link on its own line.
 * @param {{href: string, label: string, icon: string, kind: string}|null} action - Link data, or null without link.
 * @returns {string} HTML string, empty without link.
 */
function renderCreatorAction(action) {
    if (!action) return '';
    return action.kind === 'email' ? getCreatorMailTemplate(action) : getCreatorActionTemplate(action);
}

/**
 * Renders the creator row of the task detail.
 * @param {Object} task - Task with optional creator.
 * @param {Object} contacts - Contacts keyed by id.
 * @returns {string} HTML string, empty without creator.
 */
function renderCreatorRow(task, contacts) {
    const view = buildCreatorView(task.creator, contacts);
    if (!view) return '';
    return getCreatorRowTemplate(view, renderCreatorAction(view.action));
}

/**
 * Renders the AI hint of the task detail.
 * @param {Object} task - Task with optional aiGenerated flag.
 * @returns {string} HTML string, empty for tasks not created by AI.
 */
function renderAiBadge(task) {
    return task.aiGenerated === true ? getAiBadgeTemplate() : '';
}
