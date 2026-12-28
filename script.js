/**
 * Validates email address format: one @, no empty domain part, ending of two or more letters.
 * @param {string} value - Email address to validate.
 * @returns {boolean} True if the email format is valid.
 * @category Shared
 * @subcategory Validation
 */
function isEmailValid(value) {
	return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-z]{2,}$/i.test((value || '').trim());
}


const NAME_DISALLOWED_PATTERN = /[^\p{L}\p{M} '.\-]/gu;


/**
 * Removes disallowed characters from an input and keeps the cursor position.
 * @param {HTMLInputElement} input - Input element to clean.
 * @param {RegExp} disallowed - Global pattern matching the characters to remove.
 * @category Shared
 * @subcategory Validation
 */
function stripInputCharacters(input, disallowed) {
	const newValue = input.value.replace(disallowed, '');
	if (input.value === newValue) return;
	const cursorPosition = input.selectionStart - (input.value.length - newValue.length);
	input.value = newValue;
	input.setSelectionRange(cursorPosition, cursorPosition);
}


/**
 * Sets the error state for a field.
 * @param {HTMLInputElement} input - Input element to mark as invalid.
 * @param {HTMLElement} message - Message element to show the error.
 * @param {string} text - Error text to display.
 * @category Shared
 * @subcategory Validation
 */
function setFieldError(input, message, text) {
	if (!input || !message) return;
	input.classList.add('input-error');
	input.setAttribute('aria-invalid', 'true');
	message.textContent = text;
	message.style.visibility = 'visible';
}


/**
 * Clears the error state for a field.
 * @param {HTMLInputElement} input - Input element to clear.
 * @param {HTMLElement} message - Message element to reset.
 * @category Shared
 * @subcategory Validation
 */
function clearFieldError(input, message) {
	if (!input || !message) return;
	input.classList.remove('input-error');
	input.setAttribute('aria-invalid', 'false');
	message.textContent = '';
	message.style.visibility = 'hidden';
}


/**
 * Enables password visibility toggles globally.
 * @category Shared
 * @subcategory UI & Init
 */
function initPasswordToggles() {
	document.querySelectorAll('.password-toggle').forEach(setupPasswordToggle);
}


/**
 * Wires a toggle button with its password input.
 * @param {HTMLButtonElement} toggle - Button that shows or hides the password.
 * @category Shared
 * @subcategory UI & Init
 */
function setupPasswordToggle(toggle) {
	const wrapper = toggle.closest('.input-field');
	const input = wrapper ? wrapper.querySelector('input') : null;
	const icon = toggle.querySelector('img');
	if (!input || !icon) return;

	const iconSources = getPasswordIconSources(icon);
	bindPasswordToggleEvents(toggle, input, icon, iconSources);
	updatePasswordToggle(toggle, input, icon, iconSources);
}


/**
 * @typedef {Object} PasswordIconSources
 * @property {string} lockSrc - Icon path for empty password input.
 * @property {string} offSrc - Icon path for hidden password state.
 * @property {string} onSrc - Icon path for visible password state.
 */

/**
 * Derives all icon source paths for password toggle states.
 * @param {HTMLImageElement} icon - Base icon element.
 * @returns {PasswordIconSources} Icon source map for all password states.
 * @category Shared
 * @subcategory UI & Init
 */
function getPasswordIconSources(icon) {
	const lockSrc = icon.getAttribute('src') || '';
	return {
		lockSrc,
		offSrc: lockSrc.replace(/[^/]+$/, 'visibility_off.svg'),
		onSrc: lockSrc.replace(/[^/]+$/, 'visibility.svg'),
	};
}


/**
 * Updates button state and icon for the current input value and visibility.
 * @param {HTMLButtonElement} toggle - Button that shows or hides the password.
 * @param {HTMLInputElement} input - Password input element.
 * @param {HTMLImageElement} icon - Icon element to update.
 * @param {PasswordIconSources} iconSources - Icon source map.
 * @category Shared
 * @subcategory UI & Init
 */
function updatePasswordToggle(toggle, input, icon, iconSources) {
	if (!input.value) input.type = 'password';
	const isVisible = input.type === 'text';
	toggle.disabled = !input.value;
	toggle.setAttribute('aria-pressed', String(isVisible));
	if (!input.value) icon.src = iconSources.lockSrc;
	else icon.src = isVisible ? iconSources.onSrc : iconSources.offSrc;
}


/**
 * Binds press, click and input events for password visibility toggling.
 * @param {HTMLButtonElement} toggle - Button that shows or hides the password.
 * @param {HTMLInputElement} input - Password input element.
 * @param {HTMLImageElement} icon - Icon element to update.
 * @param {PasswordIconSources} iconSources - Icon source map.
 * @category Shared
 * @subcategory UI & Init
 */
function bindPasswordToggleEvents(toggle, input, icon, iconSources) {
	toggle.addEventListener('mousedown', (event) => event.preventDefault());
	toggle.addEventListener('click', () => {
		input.type = input.type === 'password' ? 'text' : 'password';
		updatePasswordToggle(toggle, input, icon, iconSources);
	});
	input.addEventListener('input', () => updatePasswordToggle(toggle, input, icon, iconSources));
}


/**
 * Returns whether Firebase auth is available.
 * @returns {boolean} True if Firebase auth is available.
 * @category Shared
 * @subcategory Firebase Logic
 */
function hasFirebaseAuth() {
	return typeof firebase !== 'undefined' && typeof firebase.auth === 'function';
}


const USER_CACHE_KEYS = ['join_summary_cache_v1', 'join_board_cache_v1', 'join_contacts_cache_v1', 'join_contacts_local'];

/**
 * Removes cached app data from the browser, so one session never shows or keeps data of another.
 * @category Shared
 * @subcategory Firebase Logic
 */
function clearUserCaches() {
	USER_CACHE_KEYS.forEach((key) => localStorage.removeItem(key));
}


/**
 * Clears session markers and cached app data for the current user,
 * so nothing from this session stays in the browser after logout.
 * Stores the logout time for pages the browser restores on back navigation.
 * @category Shared
 * @subcategory Firebase Logic
 */
function clearUserSession() {
	sessionStorage.removeItem('userId');
	sessionStorage.removeItem('guestLogin');
	localStorage.removeItem('guestLogin');
	sessionStorage.removeItem('showGreeting');
	sessionStorage.setItem('logoutAt', String(Date.now()));
	clearUserCaches();
}


/**
 * Resolves the login path based on current page location.
 * @returns {string} Login page path.
 * @category Shared
 * @subcategory UI & Init
 */
function getLoginPath() {
	return window.location.pathname.includes('/sites/') ? '../login.html' : './login.html';
}


/**
 * Signs the current user out if Firebase auth is available.
 * @returns {Promise<void>} Resolves after sign-out attempt.
 * @category Shared
 * @subcategory Firebase Logic
 */
async function signOutIfPossible() {
	if (!hasFirebaseAuth()) return;
	try {
		await firebase.auth().signOut();
	} catch (error) {
		return;
	}
}


/**
 * Handles logging out and redirects to login.
 * @returns {Promise<void>} Resolves after redirect is triggered.
 * @category Shared
 * @subcategory Firebase Logic
 */
async function handleLogout() {
	await signOutIfPossible();
	clearUserSession();
	window.location.href = getLoginPath();
}


/**
 * Wires logout links to clear auth state safely.
 * @category Shared
 * @subcategory UI & Init
 */
function initLogoutLinks() {
	const links = document.querySelectorAll('[data-logout="1"]');
	if (!links.length) return;
	links.forEach((link) =>
		link.addEventListener('click', (event) => {
			event.preventDefault();
			handleLogout();
		})
	);
}


/**
 * Adds a help link to profile menu for mobile layout.
 * @param {HTMLElement | null} profileMenu - Profile menu overlay element.
 * @category Shared
 * @subcategory UI & Init
 */
function initMobileHelpLink(profileMenu) {
	if (!profileMenu) return;
	const list = profileMenu.querySelector('.flex-container');
	if (!list || list.querySelector('[data-mobile-help="1"]')) return;
	insertMobileHelpLink(list, buildMobileHelpItem());
}


/**
 * Builds the mobile help list item for the profile menu.
 * @returns {HTMLLIElement} List item containing the help link.
 * @category Shared
 * @subcategory UI & Init
 */
function buildMobileHelpItem() {
	const helpLi = document.createElement('li');
	helpLi.className = 'hover-container mobile-help-link';
	const helpAnchor = document.createElement('a');
	helpAnchor.href = window.location.pathname.includes('/sites/') ? './help.html' : './sites/help.html';
	helpAnchor.textContent = 'Help';
	helpAnchor.setAttribute('data-mobile-help', '1');
	helpLi.appendChild(helpAnchor);
	return helpLi;
}


/**
 * Inserts the mobile help item at the top of the profile menu list.
 * @param {HTMLElement} list - Target list element.
 * @param {HTMLLIElement} helpItem - Help list item element.
 * @category Shared
 * @subcategory UI & Init
 */
function insertMobileHelpLink(list, helpItem) {
	const firstItem = list.firstElementChild;
	if (firstItem) {
		list.insertBefore(helpItem, firstItem);
		return;
	}
	list.appendChild(helpItem);
}


/**
 * Checks whether the previous page in this tab belongs to this site.
 * @returns {boolean} True when going back stays inside the app.
 * @category Shared
 * @subcategory Navigation
 */
function canGoBackInApp() {
	if (!document.referrer || window.history.length < 2) return false;
	return new URL(document.referrer).origin === window.location.origin;
}


/**
 * Returns to the previous page, or follows the link's own target when there is none.
 * @param {MouseEvent} event - Click on a back link.
 * @category Shared
 * @subcategory Navigation
 */
function handlePageBackClick(event) {
	const hasModifier = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
	if (hasModifier || !canGoBackInApp()) return;
	event.preventDefault();
	window.history.back();
}


/**
 * Wires every back link of the page.
 * @category Shared
 * @subcategory Navigation
 */
function initPageBackLinks() {
	document.querySelectorAll('[data-page-back]').forEach((link) => {
		link.addEventListener('click', handlePageBackClick);
	});
}


/**
 * Toggles the profile menu on its button and closes it on a click outside.
 * @param {HTMLElement} profileBtn - Button that opens the menu.
 * @param {HTMLElement} profileMenu - Profile menu element.
 * @returns {void}
 * @category Shared
 * @subcategory UI & Init
 */
function bindProfileMenuToggle(profileBtn, profileMenu) {
	profileBtn.addEventListener('click', (event) => {
		event.stopPropagation();
		profileMenu.classList.toggle('is-open');
	});
	profileMenu.addEventListener('click', (event) => event.stopPropagation());
	document.addEventListener('click', (event) => {
		if (profileMenu.contains(event.target) || profileBtn.contains(event.target)) return;
		profileMenu.classList.remove('is-open');
	});
}


/**
 * Initializes the profile menu toggle functionality.
 * @returns {void}
 * @category Shared
 * @subcategory UI & Init
 */
function initProfileMenu() {
	const profileBtn = document.getElementById('profile-btn');
	const profileMenus = document.querySelectorAll('#profile-menu');
	const profileMenu = profileMenus[profileMenus.length - 1] || null;
	if (profileBtn && profileMenu) {
		initMobileHelpLink(profileMenu);
		bindProfileMenuToggle(profileBtn, profileMenu);
	}
	initLogoutLinks();
}


document.addEventListener('DOMContentLoaded', initProfileMenu);


/**
 * Lets iOS Safari end the pressed state of a button when the touch ends.
 * @category Shared
 * @subcategory UI & Init
 */
function enableTouchPressedState() {
	document.addEventListener('touchstart', () => {}, { passive: true });
}

enableTouchPressedState();
document.addEventListener('DOMContentLoaded', initPageBackLinks);
