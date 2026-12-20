const CONTACT_KEYBOARD_DEVICE_QUERY = '(hover: hover) and (pointer: fine)';
const CONTACT_KEYBOARD_MIN_HEIGHT = 150;


/**
 * Returns overlay elements used for add/edit states.
 * @returns {{overlay: HTMLElement, title: HTMLElement | null, subtitle: HTMLElement | null, submitLabel: HTMLElement | null, deleteButton: HTMLButtonElement | null, cancelButton: HTMLButtonElement | null, formMessage: HTMLElement | null, avatar: HTMLElement | null, avatarIcon: HTMLElement | null, avatarText: HTMLElement | null} | null}
 * @category Contacts
 * @subcategory UI & Init
 */
function getContactOverlayElements() {
	const overlay = document.getElementById('contact-overlay');
	if (!overlay) return null;
	return {
		overlay,
		title: overlay.querySelector('[data-role="contact-title"]'),
		subtitle: overlay.querySelector('[data-role="contact-subtitle"]'),
		submitLabel: overlay.querySelector('[data-role="contact-submit-label"]'),
		deleteButton: overlay.querySelector('[data-role="contact-delete"]'),
		cancelButton: overlay.querySelector('[data-role="contact-cancel"]'),
		formMessage: overlay.querySelector('[data-role="contact-form-message"]'),
		avatar: overlay.querySelector('.contact-overlay__avatar'),
		avatarIcon: overlay.querySelector('[data-role="contact-avatar-icon"]'),
		avatarText: overlay.querySelector('[data-role="contact-avatar-text"]'),
	};
}


/**
 * Opens the contact overlay as a modal dialog.
 * @category Contacts
 * @subcategory UI & Init
 */
function openContactOverlay() {
	const overlay = document.getElementById('contact-overlay');
	if (!overlay || overlay.open) return;
	overlay.classList.remove('is-instant');
	overlay.showModal();
	overlay.querySelector('.contact-overlay__panel').scrollTop = 0;
	document.body.classList.add('contact-overlay-open');
	focusContactNameField(overlay);
}


/**
 * Closes the contact overlay.
 * @param {boolean} [immediate=false] - Skips the closing transition.
 * @category Contacts
 * @subcategory UI & Init
 */
function closeContactOverlay(immediate = false) {
	const overlay = document.getElementById('contact-overlay');
	if (!overlay || !overlay.open) return;
	overlay.classList.toggle('is-instant', immediate);
	overlay.close();
}


/**
 * Puts the cursor behind the name on devices with a keyboard; touch devices keep their keyboard closed.
 * @param {HTMLDialogElement} overlay - Contact overlay element.
 * @category Contacts
 * @subcategory UI & Init
 */
function focusContactNameField(overlay) {
	if (!window.matchMedia(CONTACT_KEYBOARD_DEVICE_QUERY).matches) return;
	const nameInput = overlay.querySelector('input[name="name"]');
	nameInput.focus();
	nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length);
}


/**
 * Fits the overlay into the visible area, which shrinks while an on-screen keyboard is open.
 * @category Contacts
 * @subcategory UI & Init
 */
function syncContactOverlayViewport() {
	const overlay = document.getElementById('contact-overlay');
	const viewport = window.visualViewport;
	if (!overlay || !viewport) return;
	overlay.style.setProperty('--contact-viewport-top', `${viewport.offsetTop}px`);
	overlay.style.setProperty('--contact-viewport-height', `${viewport.height}px`);
	const coveredHeight = document.documentElement.clientHeight - viewport.height;
	overlay.classList.toggle('is-keyboard-open', coveredHeight > CONTACT_KEYBOARD_MIN_HEIGHT);
}


/**
 * Collects contact form fields.
 * @returns {{form: HTMLFormElement, nameInput: HTMLInputElement, emailInput: HTMLInputElement, phoneInput: HTMLInputElement, submitButton: HTMLButtonElement, messages: Record<string, HTMLElement> } | null}
 * @category Contacts
 * @subcategory UI & Init
 */
function getContactFields() {
	const form = document.querySelector('.contact-overlay__form');
	if (!form) return null;
	const nameInput = form.querySelector('input[name="name"]');
	const emailInput = form.querySelector('input[name="email"]');
	const phoneInput = form.querySelector('input[name="phone"]');
	const submitButton = form.querySelector('button[type="submit"]');
	const messages = {};
	form.querySelectorAll('.contact-overlay__message').forEach((node) => {
		const key = node.getAttribute('data-field');
		if (key) messages[key] = node;
	});
	if (!nameInput || !emailInput || !phoneInput || !submitButton) return null;
	return { form, nameInput, emailInput, phoneInput, submitButton, messages };
}


/**
 * Clears validation errors for contact fields.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @category Contacts
 * @subcategory UI & Init
 */
function clearContactErrors(fields) {
	if (!fields) return;
	clearFieldError(fields.nameInput, fields.messages.name);
	clearFieldError(fields.emailInput, fields.messages.email);
	clearFieldError(fields.phoneInput, fields.messages.phone);
}


/**
 * Sets the overlay form message.
 * @param {string} text - Message text.
 * @category Contacts
 * @subcategory UI & Init
 */
function setContactFormMessage(text) {
	const elements = getContactOverlayElements();
	if (!elements?.formMessage) return;
	elements.formMessage.textContent = text;
	elements.formMessage.classList.toggle('is-hidden', !text);
}


/**
 * Returns the avatar color of a contact: the stored one, else the color of its name.
 * @param {{name?: string, color?: string} | null} contact - Contact data.
 * @returns {string} Hex color string.
 * @category Contacts
 * @subcategory UI & Init
 */
function getContactAvatarColor(contact) {
	return getStoredAvatarColor(contact);
}


/**
 * Updates the avatar for add/edit modes.
 * @param {{avatar: HTMLElement | null, avatarText: HTMLElement | null} | null} elements - Overlay elements.
 * @param {{name?: string, color?: string} | null} contact - Contact data.
 * @param {boolean} useInitials - Whether to show initials.
 * @category Contacts
 * @subcategory UI & Init
 */
function updateContactAvatar(elements, contact, useInitials) {
	if (!elements?.avatar || !elements.avatarText) return;
	if (!useInitials) {
		elements.avatar.classList.remove('has-initials');
		elements.avatarText.textContent = '';
		elements.avatar.style.backgroundColor = '';
		return;
	}
	const parts = String(contact?.name || '').trim().split(/\s+/).filter(Boolean);
	let initials = '';
	if (parts.length === 1) initials = parts[0].slice(0, 2);
	if (parts.length > 1) initials = `${parts[0][0]}${parts[parts.length - 1][0]}`;
	initials = initials.toUpperCase();
	elements.avatarText.textContent = initials || 'U';
	elements.avatar.classList.add('has-initials');
	elements.avatar.style.backgroundColor = getContactAvatarColor(contact);
}


/**
 * Updates overlay copy and actions for add/edit modes.
 * @param {'add' | 'edit'} mode - Overlay mode.
 * @param {boolean} [canDelete=true] - Whether the edit mode offers "Delete".
 * @category Contacts
 * @subcategory UI & Init
 */
function setContactOverlayMode(mode, canDelete = true) {
	const elements = getContactOverlayElements();
	if (!elements) return;
	const isEdit = mode === 'edit';
	elements.overlay.classList.toggle('contact-overlay--edit', isEdit);
	if (elements.title) elements.title.textContent = isEdit ? 'Edit contact' : 'Add contact';
	if (elements.subtitle) {
		elements.subtitle.textContent = 'Tasks are better with a team!';
		elements.subtitle.classList.toggle('is-hidden', isEdit);
	}
	if (elements.submitLabel) elements.submitLabel.textContent = isEdit ? 'Save' : 'Create contact';
	elements.deleteButton?.classList.toggle('is-hidden', !isEdit || !canDelete);
	elements.cancelButton?.classList.toggle('is-hidden', isEdit);
}


/**
 * Applies contact data to the form fields.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @param {{name?: string, email?: string, phone?: string} | null} contact - Contact data.
 * @category Contacts
 * @subcategory UI & Init
 */
function applyContactToForm(fields, contact) {
	if (!fields) return;
	fields.nameInput.value = contact?.name || '';
	fields.emailInput.value = contact?.email || '';
	fields.phoneInput.value = contact?.phone || '';
}


/**
 * Prepares the contact form for edit mode.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @param {string} contactId - Contact id.
 * @category Contacts
 * @subcategory UI & Init
 */
function prepareEditContactForm(fields, contactId) {
	fields.form.dataset.mode = 'edit';
	fields.form.dataset.contactId = contactId || '';
	clearContactErrors(fields);
	setContactFormMessage('');
}


/**
 * Loads contact data into the edit form and updates avatar state.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @param {string} contactId - Contact id.
 * @param {{name?: string, email?: string, phone?: string} | null} contact - Optional contact data.
 * @returns {Promise<void>} Resolves after form hydration completes.
 * @category Contacts
 * @subcategory UI & Init
 */
async function hydrateEditContactForm(fields, contactId, contact) {
	const data = contact || (await fetchContact(contactId));
	applyContactToForm(fields, data);
	updateContactAvatar(getContactOverlayElements(), data, true);
}


/**
 * Opens the overlay in edit mode with contact data.
 * @param {string} contactId - Contact id.
 * @param {{name?: string, email?: string, phone?: string} | null} contact - Contact data.
 * @returns {Promise<void>} Resolves after opening.
 * @category Contacts
 * @subcategory UI & Init
 */
async function openEditContactOverlay(contactId, contact) {
	setContactOverlayMode('edit', !isSelfContactId(contactId));
	const fields = getContactFields();
	if (fields) {
		prepareEditContactForm(fields, contactId);
		await hydrateEditContactForm(fields, contactId, contact);
	}
	openContactOverlay();
}

window.contactsOverlay = {
	openEditContactOverlay,
};
