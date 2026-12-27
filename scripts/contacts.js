const CONTACT_TOAST_MS = 800;


/**
 * Shows the error of one contact field when its value is not valid.
 * @param {HTMLInputElement} input - Field input.
 * @param {HTMLElement} message - Error element of the field.
 * @param {boolean} isValid - Whether the field value is valid.
 * @param {string} text - Error text to show.
 * @returns {boolean} The given validity.
 * @category Contacts
 * @subcategory Validation
 */
function checkContactField(input, message, isValid, text) {
	if (!isValid) setFieldError(input, message, text);
	return isValid;
}


/**
 * Validates contact form fields and shows errors.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @returns {boolean} True if valid.
 * @category Contacts
 * @subcategory Validation
 */
function validateContactFields(fields) {
	if (!fields) return false;
	const { nameInput, emailInput, phoneInput, messages } = fields;
	const results = [
		checkContactField(nameInput, messages.name, Boolean(nameInput.value.trim()), 'Please enter a name.'),
		checkContactField(emailInput, messages.email, isEmailValid(emailInput.value.trim()), 'Please enter a valid email.'),
		checkContactField(phoneInput, messages.phone, Boolean(phoneInput.value.trim()), 'Please enter a phone number.'),
	];
	return results.every(Boolean);
}


/**
 * Binds field events to clear validation messages.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
 * @category Contacts
 * @subcategory UI & Init
 */
function bindContactFieldEvents(fields) {
	if (!fields) return;
	fields.nameInput.addEventListener('input', () => {
		clearFieldError(fields.nameInput, fields.messages.name);
	});
	fields.emailInput.addEventListener('input', () => {
		clearFieldError(fields.emailInput, fields.messages.email);
	});
	fields.phoneInput.addEventListener('input', () => {
		clearFieldError(fields.phoneInput, fields.messages.phone);
	});
}


/**
 * Refreshes the contact list using external renderer if available.
 * @returns {Promise<void>} Resolves after refresh completes.
 * @category Contacts
 * @subcategory UI & Init
 */
async function refreshContactsList() {
	if (typeof window.loadContacts === 'function') {
		await window.loadContacts({ preferCache: false });
	}
}


/**
 * Resets the add-contact form to its default state.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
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
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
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
 * Asks for confirmation, then deletes the contact and reports the result.
 * @param {string} contactId - Contact id.
 * @category Contacts
 * @subcategory Firebase Logic
 */
function requestContactDelete(contactId) {
	if (!contactId) return;
	showDeleteConfirm(async () => {
		await deleteContact(contactId);
		await refreshContactsList();
		closeContactOverlay(true);
		const isDeleted = !contactsState.some((contact) => contact.id === contactId);
		if (isDeleted) showContactToast('Contact deleted');
		else showContactToast('The contact could not be deleted.', TOAST_ERROR_MS);
	});
}


/**
 * Submits contact form data and handles follow-up UI state.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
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
	await refreshContactsList();
	fields.form.reset();
	closeContactOverlay(true);
	if (mode !== 'edit') showContactToast('Contact successfully created');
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
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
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
	} finally {
		fields.submitButton.disabled = false;
	}
}


/**
 * Binds the contact form submit handler.
 * @param {ReturnType<typeof getContactFields>} fields - Contact form fields.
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
