const AUTH_GUARD_LOGOUT_AT = sessionStorage.getItem('logoutAt');


/**
 * Resolves the login page path used by the auth guard redirect.
 * @returns {string} Relative path to the login page.
 * @category Auth Guard
 * @subcategory Navigation
 */
function getAuthGuardLoginPath() {
	return '../login.html';
}


/**
 * Checks whether Firebase auth is available in the current runtime.
 * @returns {boolean} True when the Firebase auth API is ready to use.
 * @category Auth Guard
 * @subcategory Validation
 */
function isFirebaseAuthAvailable() {
	return typeof firebase !== 'undefined' && typeof firebase.auth === 'function';
}


/**
 * Determines whether a guest session is currently active.
 * @returns {boolean} True when guest login is enabled in session or local storage.
 * @category Auth Guard
 * @subcategory Session
 */
function isGuestSessionActive() {
	return sessionStorage.getItem('guestLogin') === '1' || localStorage.getItem('guestLogin') === '1';
}


/**
 * Redirects the current page to the login route.
 * @returns {void}
 * @category Auth Guard
 * @subcategory Navigation
 */
function redirectToAuthGuardLogin() {
	window.location.replace(getAuthGuardLoginPath());
}


/**
 * Reveals the page after auth guard checks complete.
 * @returns {void}
 * @category Auth Guard
 * @subcategory UI
 */
function releaseAuthGuardVisibility() {
	document.documentElement.classList.remove('auth-check-pending');
}


/**
 * Releases the page for a signed-in user or guest, otherwise redirects to login.
 * @param {firebase.User|null} user - Restored Firebase user.
 * @returns {void}
 * @category Auth Guard
 * @subcategory Lifecycle
 */
function handleAuthGuardState(user) {
	if (user || isGuestSessionActive()) {
		releaseAuthGuardVisibility();
		return;
	}
	redirectToAuthGuardLogin();
}


/**
 * Enforces access control for protected pages.
 * Allows guest sessions, validates Firebase availability,
 * and redirects unauthenticated users to login.
 * @returns {void}
 * @category Auth Guard
 * @subcategory Lifecycle
 */
function enforceAuthGuard() {
	if (isGuestSessionActive()) {
		releaseAuthGuardVisibility();
		return;
	}
	if (!isFirebaseAuthAvailable()) {
		redirectToAuthGuardLogin();
		return;
	}
	firebase.auth().onAuthStateChanged(handleAuthGuardState);
}


/**
 * Checks whether this tab holds the marker of a guest or member session.
 * @returns {boolean} True when a session marker exists.
 * @category Auth Guard
 * @subcategory Session
 */
function hasAuthGuardSessionMarker() {
	return isGuestSessionActive() || Boolean(sessionStorage.getItem('userId'));
}


/**
 * Handles a page the browser restored on back navigation after a logout in this tab:
 * hides it, then goes to login or reloads for a new session.
 * @param {PageTransitionEvent} event - Page show event.
 * @returns {void}
 * @category Auth Guard
 * @subcategory Lifecycle
 */
function handleAuthGuardPageShow(event) {
	if (!event.persisted || sessionStorage.getItem('logoutAt') === AUTH_GUARD_LOGOUT_AT) return;
	document.documentElement.classList.add('auth-page-left');
	if (hasAuthGuardSessionMarker()) window.location.reload();
	else window.location.replace(getAuthGuardLoginPath());
}


window.addEventListener('pageshow', handleAuthGuardPageShow);
enforceAuthGuard();
