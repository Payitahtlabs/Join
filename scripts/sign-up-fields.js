/**
 * Collects sign-up form fields and related message elements.
 * @param {HTMLFormElement} form - The sign-up form element.
 * @returns {Object | null} Collected form fields or null if missing.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function getSignupFields(form) {
	const fields = collectSignupFields(form);
	if (hasMissingSignupField(fields)) return null;
	return { form, ...fields };
}


/**
 * Combines all sign-up input and message elements.
 * @param {HTMLFormElement} form - The sign-up form element.
 * @returns {Object} Input and message elements by name, each null if missing.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function collectSignupFields(form) {
	const inputFields = collectSignupInputFields(form);
	const messageFields = collectSignupMessageFields(form);
	return { ...inputFields, ...messageFields };
}


/**
 * Collects sign-up input elements.
 * @param {HTMLFormElement} form - The sign-up form element.
 * @returns {{nameInput: HTMLInputElement | null, emailInput: HTMLInputElement | null, passwordInput: HTMLInputElement | null, confirmInput: HTMLInputElement | null, privacyInput: HTMLInputElement | null, submitButton: HTMLButtonElement | null}} Input element map.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function collectSignupInputFields(form) {
	return {
		nameInput: form.querySelector('input[name="name"]'),
		emailInput: form.querySelector('input[name="email"]'),
		passwordInput: form.querySelector('input[name="password"]'),
		confirmInput: form.querySelector('input[name="confirmPassword"]'),
		privacyInput: form.querySelector('input[name="privacy"]'),
		submitButton: form.querySelector('button[type="submit"]'),
	};
}


/**
 * Collects sign-up message elements.
 * @param {HTMLFormElement} form - The sign-up form element.
 * @returns {{nameMessage: HTMLElement | null, emailMessage: HTMLElement | null, passwordMessage: HTMLElement | null, confirmMessage: HTMLElement | null, privacyMessage: HTMLElement | null}} Message element map.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function collectSignupMessageFields(form) {
	return {
		nameMessage: form.querySelector('#msg-name'),
		emailMessage: form.querySelector('#msg-email'),
		passwordMessage: form.querySelector('#msg-password'),
		confirmMessage: form.querySelector('#msg-confirmPassword'),
		privacyMessage: form.querySelector('#msg-privacy'),
	};
}


/**
 * Checks whether required sign-up nodes are missing.
 * @param {Record<string, HTMLElement | HTMLInputElement | HTMLButtonElement | null>} fields - Collected field map.
 * @returns {boolean} True when at least one required element is missing.
 * @category Sign-Up
 * @subcategory Validation
 */
function hasMissingSignupField(fields) {
	return Object.values(fields).some((value) => !value);
}


/**
 * Hides all inline validation messages on initial load.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function initMessageVisibility(fields) {
	[
		fields.nameMessage,
		fields.emailMessage,
		fields.passwordMessage,
		fields.confirmMessage,
		fields.privacyMessage,
	].forEach((message) => {
		message.style.visibility = 'hidden';
	});
}


/**
 * Clears a field error as soon as the user types.
 * @param {HTMLInputElement} input - Input to observe.
 * @param {HTMLElement} message - Field-level message element.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function bindSignupInputField(input, message) {
	input.addEventListener('input', () => clearFieldError(input, message));
}


/**
 * Validates a filled field as soon as the user leaves it.
 * @param {HTMLInputElement} input - Input to observe.
 * @param {function(SignupFields): boolean} validateField - Field validator.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function bindSignupBlurField(input, validateField, fields) {
	input.addEventListener('blur', () => {
		if (input.value.trim()) validateField(fields);
	});
}


/**
 * Binds the privacy checkbox to the submit button state.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function bindPrivacyField(fields) {
	fields.privacyInput.addEventListener('change', () => {
		if (fields.privacyInput.checked) clearFieldError(fields.privacyInput, fields.privacyMessage);
		updateSignupButtonState(fields);
	});
}


/**
 * Binds all sign-up field events.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function bindSignupFieldEvents(fields) {
	initMessageVisibility(fields);
	bindSignupInputField(fields.nameInput, fields.nameMessage);
	fields.nameInput.addEventListener('input', () => stripInputCharacters(fields.nameInput, NAME_DISALLOWED_PATTERN));
	bindSignupInputField(fields.emailInput, fields.emailMessage);
	bindSignupInputField(fields.passwordInput, fields.passwordMessage);
	bindSignupInputField(fields.confirmInput, fields.confirmMessage);
	bindSignupBlurField(fields.emailInput, validateEmailField, fields);
	bindSignupBlurField(fields.passwordInput, validatePasswordField, fields);
	bindSignupBlurField(fields.confirmInput, validateConfirmField, fields);
	bindPrivacyField(fields);
	updateSignupButtonState(fields);
}


/**
 * Locks the submit button until the privacy policy is accepted.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory UI & Init
 */
function updateSignupButtonState(fields) {
	const isLoading = fields.submitButton.dataset.loading === '1';
	fields.submitButton.disabled = isLoading || !fields.privacyInput.checked;
}


/**
 * Clears all inline sign-up validation errors.
 * @param {SignupFields} fields - Collected sign-up form fields.
 * @category Sign-Up
 * @subcategory Validation
 */
function clearSignupFieldErrors(fields) {
	clearFieldError(fields.nameInput, fields.nameMessage);
	clearFieldError(fields.emailInput, fields.emailMessage);
	clearFieldError(fields.passwordInput, fields.passwordMessage);
	clearFieldError(fields.confirmInput, fields.confirmMessage);
	clearFieldError(fields.privacyInput, fields.privacyMessage);
}
