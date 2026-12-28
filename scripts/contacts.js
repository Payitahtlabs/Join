const CONTACT_TOAST_MS = 800;
const CONTACT_FIELD_NAMES = ['name', 'email', 'phone'];


/**
 * Returns the error text of one contact field, or an empty string when its value is valid.
 * The phone number of the own account is optional.
 * @param {ContactFields} fields - Contact form fields.
 * @param {'name' | 'email' | 'phone'} name - Name of the field.
 * @returns {string} Error text or an empty string.
 * @category Contacts
 * @subcategory Validation
 */
function getContactFieldError(fields, name) {
	const value = fields[`${name}Input`].value.trim();
	if (name === 'name') return value ? '' : 'Please enter a name.';
	if (name === 'email') return isEmailValid(value) ? '' : 'Please enter a valid email.';
	const isOptional = isSelfContactId(fields.form.dataset.contactId);
	return value || isOptional ? '' : 'Please enter a phone number.';
}


/**
 * Validates one contact field and shows or clears its error.
 * @param {ContactFields} fields - Contact form fields.
 * @param {'name' | 'email' | 'phone'} name - Name of the field.
 * @returns {boolean} True if the field is valid.
 * @category Contacts
 * @subcategory Validation
 */
function validateContactField(fields, name) {
	const error = getContactFieldError(fields, name);
	const input = fields[`${name}Input`];
	if (error) setFieldError(input, fields.messages[name], error);
	else clearFieldError(input, fields.messages[name]);
	return !error;
}


/**
 * Validates contact form fields, shows errors and focuses the first invalid field.
 * @param {ContactFields | null} fields - Contact form fields.
 * @returns {boolean} True if valid.
 * @category Contacts
 * @subcategory Validation
 */
function validateContactFields(fields) {
	if (!fields) return false;
	const invalidNames = CONTACT_FIELD_NAMES.filter((name) => !validateContactField(fields, name));
	if (invalidNames.length) fields[`${invalidNames[0]}Input`].focus();
	return invalidNames.length === 0;
}


/**
 * Clears the error of a field while typing and validates a filled field when the user leaves it.
 * @param {ContactFields | null} fields - Contact form fields.
 * @category Contacts
 * @subcategory UI & Init
 */
function bindContactFieldEvents(fields) {
	if (!fields) return;
	CONTACT_FIELD_NAMES.forEach((name) => {
		const input = fields[`${name}Input`];
		input.addEventListener('input', () => clearFieldError(input, fields.messages[name]));
		input.addEventListener('blur', () => {
			if (input.value.trim()) validateContactField(fields, name);
		});
	});
}


/**
 * Refreshes the contact list using external renderer if available.
 * @returns {Promise<boolean>} True when the fresh contacts were loaded.
 * @category Contacts
 * @subcategory UI & Init
 */
async function refreshContactsList() {
	if (typeof window.loadContacts !== 'function') return false;
	return window.loadContacts({ preferCache: false });
}


/**
 * Resets the add-contact form to its default state.
 * @param {ContactFields | null} fields - Contact form fields.
 * @category Contacts
 * @subcategory UI & Init
 */
function prepareAddContactForm(fields) {
	if (!fields) return;
	fields.form.dataset.mode = 'add';
	fields.form.dataset.contactId = '';
	fields.form.reset();
	clearContactErrors(fields);
	updateContactAvatar(getContactOverlayElements(), null, false);
	setContactFormMessage('');
}


/**
 * Builds a normalized payload from current form values.
 * An existing contact keeps its avatar color; a new one gets the color of its name.
 * @param {ContactFields} fields - Contact form fields.
 * @returns {{name: string, email: string, phone: string, color: string}} Normalized contact payload.
 * @category Contacts
 * @subcategory Data Handling
 */
function getContactFormPayload(fields) {
	const name = fields.nameInput.value.trim();
	const email = fields.emailInput.value.trim().toLowerCase();
	const phone = fields.phoneInput.value.trim();
	const existing = contactsState.find((contact) => contact.id === fields.form.dataset.contactId);
	const color = getContactAvatarColor(existing || { name });
	return { name, email, phone, color };
}


/**
 * Persists contact form data for add/edit modes.
 * @param {'add' | 'edit'} mode - Active form mode.
 * @param {string} contactId - Contact id for edit mode.
 * @param {{name: string, email: string, phone: string, color: string}} payload - Form payload.
 * @returns {Promise<string>} Id of the saved contact, empty when nothing was saved.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function persistContactForm(mode, contactId, payload) {
	if (mode !== 'edit') return saveContact({ ...payload, createdAt: Date.now() });
	if (!contactId) return '';
	await updateContact(contactId, payload);
	return contactId;
}


/**
 * Shows a message next to the contact details.
 * @param {string} message - Text to show.
 * @param {number} [duration=CONTACT_TOAST_MS] - Visible time in ms.
 * @category Contacts
 * @subcategory UI & Init
 */
function showContactToast(message, duration = CONTACT_TOAST_MS) {
	const toast = document.getElementById('toast');
	const details = document.getElementById('contact-details');
	if (!toast || !details) return;
	toast.style.setProperty('--contact-toast-left', `${details.getBoundingClientRect().left}px`);
	showToast(message, { duration });
}


/**
 * Scrolls the selected contact into view and moves the focus to its row.
 * @category Contacts
 * @subcategory UI & Init
 */
function revealSelectedContact() {
	const row = document.querySelector('.contact-box.is-selected');
	if (!row) return;
	row.scrollIntoView({ block: 'nearest' });
	row.focus({ preventScroll: true });
}


/**
 * Reports a failed delete inside the open overlay, otherwise next to the details.
 * @category Contacts
 * @subcategory UI & Init
 */
function reportContactDeleteFailure() {
	const text = 'The contact could not be deleted.';
	if (document.getElementById('contact-overlay')?.open) setContactFormMessage(text);
	else showContactToast(text, TOAST_ERROR_MS);
}


/**
 * Asks for confirmation, then deletes the contact and reports the result.
 * After a failed delete nothing changes and the overlay stays open.
 * @param {string} contactId - Contact id.
 * @category Contacts
 * @subcategory Firebase Logic
 */
function requestContactDelete(contactId) {
	if (!contactId) return;
	showDeleteConfirm(async () => {
		const isDeleted = await deleteContact(contactId).then(() => true, () => false);
		if (!isDeleted) return reportContactDeleteFailure();
		const isRefreshed = await refreshContactsList();
		closeContactOverlay(true);
		if (isRefreshed) showContactToast('Contact deleted');
	});
}


/**
 * Submits contact form data and handles follow-up UI state.
 * @param {ContactFields} fields - Contact form fields.
 * @returns {Promise<boolean>} True when submit completed successfully.
 * @category Contacts
 * @subcategory Firebase Logic
 */
async function submitContactForm(fields) {
	const mode = fields.form.dataset.mode || 'add';
	const payload = getContactFormPayload(fields);
	const savedId = await persistContactForm(mode, fields.form.dataset.contactId, payload);
	if (!savedId) return false;
	if (mode !== 'edit') selectedContactId = savedId;
	const isRefreshed = await refreshContactsList();
	fields.form.reset();
	closeContactOverlay(true);
	if (mode !== 'edit' && isRefreshed) showContactToast('Contact successfully created');
	revealSelectedContact();
	return true;
}


/**
 * Initializes the add contact overlay interactions.
 * @category Contacts
 * @subcategory UI & Init
 */
function initContactOverlay() {
	const trigger = document.getElementById('add-contact-btn');
	const overlay = document.getElementById('contact-overlay');
	if (!trigger || !overlay) return;
	trigger.addEventListener('click', () => {
		setContactOverlayMode('add');
		prepareAddContactForm(getContactFields());
		openContactOverlay();
	});
	const closeTargets = overlay.querySelectorAll('[data-contact-overlay-close]');
	closeTargets.forEach((node) => node.addEventListener('click', () => closeContactOverlay()));
	overlay.addEventListener('close', () => document.body.classList.remove('contact-overlay-open'));
	bindContactOverlayOutsideClose(overlay);
	bindContactOverlayViewport();
}


/**
 * Closes the overlay on a click beside the panel; a drag that started inside does not count.
 * @param {HTMLDialogElement} overlay - Contact overlay element.
 * @category Contacts
 * @subcategory UI & Init
 */
function bindContactOverlayOutsideClose(overlay) {
	let pressedOutside = false;
	overlay.addEventListener('pointerdown', (event) => {
		pressedOutside = event.target === overlay;
	});
	overlay.addEventListener('click', (event) => {
		if (pressedOutside && event.target === overlay) closeContactOverlay();
	});
}


/**
 * Keeps the overlay inside the visible area while it changes.
 * @category Contacts
 * @subcategory UI & Init
 */
function bindContactOverlayViewport() {
	if (!window.visualViewport) return;
	window.visualViewport.addEventListener('resize', syncContactOverlayViewport);
	window.visualViewport.addEventListener('scroll', syncContactOverlayViewport);
	syncContactOverlayViewport();
}


/**
 * Initializes the add contact form submission.
 * @category Contacts
 * @subcategory UI & Init
 */
function initContactForm() {
	const fields = getContactFields();
	if (!fields) return;
	bindContactFieldEvents(fields);
	const elements = getContactOverlayElements();
	if (elements?.deleteButton) {
		elements.deleteButton.addEventListener('click', () => requestContactDelete(fields.form.dataset.contactId));
	}
	initializeContactFormSubmit(fields);
}


/**
 * Validates and submits the contact form, then re-enables the submit button.
 * @param {SubmitEvent} event - Submit event of the contact form.
 * @param {ContactFields} fields - Contact form fields.
 * @returns {Promise<void>} Resolves after the submit attempt.
 * @category Contacts
 * @subcategory UI & Init
 */
async function handleContactFormSubmit(event, fields) {
	event.preventDefault();
	clearContactErrors(fields);
	setContactFormMessage('');
	if (!validateContactFields(fields)) return;
	fields.submitButton.disabled = true;
	try {
		const isSubmitted = await submitContactForm(fields);
		if (!isSubmitted) setContactFormMessage('Contact cannot be saved without an id.');
	} catch {
		setContactFormMessage('The contact could not be saved.');
	} finally {
		fields.submitButton.disabled = false;
	}
}


/**
 * Binds the contact form submit handler.
 * @param {ContactFields | null} fields - Contact form fields.
 * @category Contacts
 * @subcategory UI & Init
 */
function initializeContactFormSubmit(fields) {
	if (!fields) return;
	fields.form.addEventListener('submit', (event) => handleContactFormSubmit(event, fields));
}


/**
 * Preselects the contact named in the link (?contact=<id>) before the list loads.
 * @category Contacts
 * @subcategory UI & Init
 */
function preselectContactFromUrl() {
	const contactId = new URLSearchParams(window.location.search).get('contact');
	if (contactId) selectedContactId = contactId;
}


document.addEventListener('DOMContentLoaded', () => {
	preselectContactFromUrl();
	initContactOverlay();
	initContactForm();
	initMobileContactDetailsControls();
	window.addEventListener('resize', scheduleContactDetailsSectionScrollabilitySync);
	window.addEventListener('load', scheduleContactDetailsSectionScrollabilitySync);
	if (typeof window.loadContacts === 'function') {
		window.loadContacts();
	}

});
