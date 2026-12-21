const INTRO_CLASS = 'intro';
const INTRO_STORAGE_KEY = 'animationPlayed';
const INTRO_FALLBACK_MS = 1600;
const INTRO_END_SELECTOR = '.welcome-splash, .login-logo';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/**
 * Returns whether the start animation should run on this page load.
 * It runs once per browser tab and never with reduced motion.
 * @returns {boolean} True if the start animation should run.
 * @category Welcome
 * @subcategory UI & Init
 */
function shouldPlayIntro() {
	if (window.matchMedia(REDUCED_MOTION_QUERY).matches) return false;
	return sessionStorage.getItem(INTRO_STORAGE_KEY) !== 'true';
}


/**
 * Starts the start animation by marking the document.
 * The stylesheet animates from this class; a timer ends it if no animation event arrives.
 * @category Welcome
 * @subcategory UI & Init
 */
function startIntro() {
	document.documentElement.classList.add(INTRO_CLASS);
	document.addEventListener('animationend', handleIntroAnimationEnd);
	setTimeout(endIntro, INTRO_FALLBACK_MS);
}


/**
 * Ends the start animation when the splash or the logo has finished.
 * @param {AnimationEvent} event - The animation end event.
 * @category Welcome
 * @subcategory UI & Init
 */
function handleIntroAnimationEnd(event) {
	if (event.target.matches(INTRO_END_SELECTOR)) endIntro();
}


/**
 * Shows the final page state and remembers that the start animation ran in this tab.
 * @category Welcome
 * @subcategory UI & Init
 */
function endIntro() {
	document.documentElement.classList.remove(INTRO_CLASS);
	document.removeEventListener('animationend', handleIntroAnimationEnd);
	sessionStorage.setItem(INTRO_STORAGE_KEY, 'true');
}


if (shouldPlayIntro()) startIntro();
