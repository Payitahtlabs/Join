const REQUEST_ENDPOINT = 'https://join.mustafa-impis.de/api/request-mail.php';
const REQUEST_MAIL_ADDRESS = 'requests@mustafa-impis.de';
const REQUEST_SUCCESS_MS = 1000;
const REQUEST_FIELD_NAMES = ['name', 'email', 'subject', 'message'];
const REQUEST_EMPTY_TEXTS = {
	name: 'Please enter your name.',
	email: 'Please enter your email address.',
	subject: 'Please enter a subject.',
	message: 'Please enter your request.',
};
const REQUEST_EMAIL_TEXT = 'Please enter a valid email address.';
const REQUEST_BLOCKED_EMAIL_TEXT = 'This address is not accepted here.';
const REQUEST_OWN_DOMAIN = REQUEST_MAIL_ADDRESS.slice(REQUEST_MAIL_ADDRESS.indexOf('@'));
const REQUEST_UNSAFE_EMAIL_PATTERN = /[,;:<>()"'\\]/;
const REQUEST_SERVER_EMAIL_ERROR = 'Invalid email address';
const REQUEST_OFFLINE_TEXT = `No connection to the server. Try again or email ${REQUEST_MAIL_ADDRESS}.`;
const REQUEST_PAUSED_TEXT = 'Requests are paused and cannot be sent at the moment.';
const REQUEST_FAILED_TEXT = `The server could not send your request. Try again or email ${REQUEST_MAIL_ADDRESS}.`;


/**
 * @typedef {Object} RequestField
 * @property {HTMLInputElement | HTMLTextAreaElement} input - The form control.
 * @property {HTMLElement} message - The error text below the control.
 */

/**
 * @typedef {Object} RequestPayload
 * @property {string} name - Name of the stakeholder.
 * @property {string} email - Email address in lower case.
 * @property {string} subject - Subject of the request.
 * @property {string} message - Text of the request.
 * @property {string} website - Value of the hidden field that only bots fill in.
 */


/**
 * Returns a form control together with its error text.
 * @param {HTMLFormElement} form - The request form.
 * @param {string} name - Name of the control.
 * @returns {RequestField} The control and its message element.
 * @category Request
 * @subcategory UI & Init
 */
function getRequestField(form, name) {
	return { input: form.elements[name], message: form.querySelector(`#msg-${name}`) };
}


/**
 * Tells whether the automation would drop a request from this address.
 * @param {string} value - Trimmed email address.
 * @returns {boolean} True for addresses of the request mailbox's domain and addresses with separator characters.
 * @category Request
 * @subcategory Validation
 */
function isEmailBlocked(value) {
	const email = value.toLowerCase();
	return email.endsWith(REQUEST_OWN_DOMAIN) || REQUEST_UNSAFE_EMAIL_PATTERN.test(email);
}


/**
 * Returns the error text for a value, or an empty string when it is valid.
 * @param {string} name - Name of the control.
 * @param {string} value - Trimmed value of the control.
 * @returns {string} Error text or an empty string.
 * @category Request
 * @subcategory Validation
 */
function getRequestError(name, value) {
	if (!value) return REQUEST_EMPTY_TEXTS[name];
	if (name === 'email' && !isEmailValid(value)) return REQUEST_EMAIL_TEXT;
	if (name === 'email' && isEmailBlocked(value)) return REQUEST_BLOCKED_EMAIL_TEXT;
	return '';
}


/**
 * Validates one control and shows or clears its error text.
 * @param {HTMLFormElement} form - The request form.
 * @param {string} name - Name of the control.
 * @returns {boolean} True if the control is valid.
 * @category Request
 * @subcategory Validation
 */
function validateRequestField(form, name) {
	const { input, message } = getRequestField(form, name);
	const error = getRequestError(name, input.value.trim());
	if (error) setFieldError(input, message, error);
	else clearFieldError(input, message);
	return !error;
}


/**
 * Validates every control and focuses the first invalid one.
 * @param {HTMLFormElement} form - The request form.
 * @returns {boolean} True if every control is valid.
 * @category Request
 * @subcategory Validation
 */
function validateRequestForm(form) {
	const invalidNames = REQUEST_FIELD_NAMES.filter((name) => !validateRequestField(form, name));
	if (invalidNames.length) form.elements[invalidNames[0]].focus();
	return invalidNames.length === 0;
}


/**
 * Clears the error of a control while typing and validates a filled control when the user leaves it.
 * @param {HTMLFormElement} form - The request form.
 * @param {string} name - Name of the control.
 * @category Request
 * @subcategory UI & Init
 */
function bindRequestField(form, name) {
	const { input, message } = getRequestField(form, name);
	input.addEventListener('input', () => {
		clearFieldError(input, message);
		setRequestFormMessage(form, '');
	});
	input.addEventListener('blur', () => {
		if (input.value.trim()) validateRequestField(form, name);
	});
}


/**
 * Shows or clears the message about a failed send.
 * @param {HTMLFormElement} form - The request form.
 * @param {string} text - Text to show; an empty string clears it.
 * @category Request
 * @subcategory UI & Init
 */
function setRequestFormMessage(form, text) {
	form.querySelector('#msg-form').textContent = text;
}


/**
 * Collects the values that are sent to the mail script.
 * @param {HTMLFormElement} form - The request form.
 * @returns {RequestPayload} Trimmed values of the form.
 * @category Request
 * @subcategory Sending
 */
function getRequestPayload(form) {
	const { name, email, subject, message, website } = form.elements;
	return {
		name: name.value.trim(),
		email: email.value.trim().toLowerCase(),
		subject: subject.value.trim(),
		message: message.value.trim(),
		website: website.value,
	};
}


/**
 * Sends the request to the mail script.
 * @param {RequestPayload} payload - Values of the form.
 * @returns {Promise<void>} Resolves when the script accepted the request.
 * @throws {TypeError} If the server cannot be reached.
 * @throws {Error} If the script rejects the request; the message is the reason the script names.
 * @category Request
 * @subcategory Sending
 */
async function sendRequest(payload) {
	const response = await fetch(REQUEST_ENDPOINT, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload),
	});
	if (response.ok) return;
	const answer = await response.json().catch(() => ({}));
	throw new Error(answer.error || 'Request not sent');
}


/**
 * Returns the message for a failed send.
 * @param {unknown} error - Error thrown while sending.
 * @returns {string} Text that names the cause and the way out.
 * @category Request
 * @subcategory Sending
 */
function getSendErrorText(error) {
	return error instanceof TypeError ? REQUEST_OFFLINE_TEXT : REQUEST_FAILED_TEXT;
}


/**
 * Locks the send button while a request is on its way.
 * @param {HTMLFormElement} form - The request form.
 * @param {boolean} isSending - Whether a request is being sent.
 * @category Request
 * @subcategory UI & Init
 */
function setRequestSending(form, isSending) {
	form.querySelector('button[type="submit"]').disabled = isSending;
}


/**
 * Confirms the request and leaves the page afterwards.
 * @category Request
 * @subcategory UI & Init
 */
function showRequestSent() {
	showToast('Request sent', { slide: true, duration: 0 });
	setTimeout(redirectToWelcome, REQUEST_SUCCESS_MS);
}


/**
 * Opens the welcome page.
 * @category Request
 * @subcategory UI & Init
 */
function redirectToWelcome() {
	window.location.href = '../index.html';
}


/**
 * Shows why sending failed: at the e-mail field if the server rejected the address, otherwise below the form.
 * @param {HTMLFormElement} form - The request form.
 * @param {unknown} error - Error thrown while sending.
 * @category Request
 * @subcategory Sending
 */
function showRequestSendError(form, error) {
	if (error?.message !== REQUEST_SERVER_EMAIL_ERROR) return setRequestFormMessage(form, getSendErrorText(error));
	const { input, message } = getRequestField(form, 'email');
	setFieldError(input, message, REQUEST_EMAIL_TEXT);
	input.focus();
}


/**
 * Validates the form and sends the request.
 * @param {SubmitEvent} event - The form submit event.
 * @returns {Promise<void>} Resolves when the send attempt has finished.
 * @category Request
 * @subcategory Sending
 */
async function handleRequestSubmit(event) {
	event.preventDefault();
	const form = event.currentTarget;
	setRequestFormMessage(form, '');
	if (!validateRequestForm(form)) return;
	setRequestSending(form, true);
	try {
		await sendRequest(getRequestPayload(form));
		showRequestSent();
	} catch (error) {
		showRequestSendError(form, error);
		setRequestSending(form, false);
	}
}


/**
 * Empties a sent form when the browser restores the page from its history.
 * @param {PageTransitionEvent} event - The page show event.
 * @param {HTMLFormElement} form - The request form.
 * @category Request
 * @subcategory UI & Init
 */
function handleRequestPageShow(event, form) {
	if (!event.persisted || document.getElementById('toast').hidden) return;
	form.reset();
	hideToast();
	setRequestSending(form, false);
}


/**
 * Locks the form while the automation is switched off and says why.
 * @param {HTMLFormElement} form - The request form.
 * @category Request
 * @subcategory UI & Init
 */
function pauseRequestForm(form) {
	form.addEventListener('submit', (event) => event.preventDefault());
	setRequestSending(form, true);
	setRequestFormMessage(form, REQUEST_PAUSED_TEXT);
}


/**
 * Wires the request form, or locks it while the automation is switched off.
 * @returns {void}
 * @category Request
 * @subcategory UI & Init
 */
function initRequestForm() {
	const form = document.querySelector('.request-form');
	if (!form) return;
	if (!AUTOMATION_ACTIVE) return pauseRequestForm(form);
	REQUEST_FIELD_NAMES.forEach((name) => bindRequestField(form, name));
	form.addEventListener('submit', handleRequestSubmit);
	window.addEventListener('pageshow', (event) => handleRequestPageShow(event, form));
}


document.addEventListener('DOMContentLoaded', initRequestForm);
