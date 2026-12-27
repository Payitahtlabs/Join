const DAILY_REQUEST_LIMIT = 10;
const COUNTER_TIME_ZONE = 'Europe/Berlin';
const COUNTER_WAIT_MS = 1000;
const COUNTER_PENDING_CLASS = 'counter-pending';
const LIMIT_REACHED_CLASS = 'limit-reached';
const AUTOMATION_PAUSED_CLASS = 'automation-paused';


/**
 * Returns the current day in the format of the counter keys (YYYY-MM-DD).
 * @returns {string} The day in the time zone of the counter.
 * @category Stakeholder
 * @subcategory Request Counter
 */
function getCounterDay() {
	return new Intl.DateTimeFormat('en-CA', { timeZone: COUNTER_TIME_ZONE }).format(new Date());
}


/**
 * Converts the stored counter value into a number between zero and the daily limit.
 * A missing entry means that no request was counted today.
 * @param {unknown} value - The value from the database.
 * @returns {number} The number of requests used today.
 * @throws {TypeError} If the stored value is not a number.
 * @category Stakeholder
 * @subcategory Request Counter
 */
function normalizeRequestCount(value) {
	if (value === null) return 0;
	if (typeof value !== 'number') throw new TypeError('Invalid request counter');
	return Math.min(Math.max(value, 0), DAILY_REQUEST_LIMIT);
}


/**
 * Reads how many requests were used today.
 * @returns {Promise<number>} The number of requests used today.
 * @category Stakeholder
 * @subcategory Request Counter
 */
async function fetchRequestCount() {
	const { databaseURL } = window.joinFirebaseConfig;
	const response = await fetch(`${databaseURL}/requestCounter/${getCounterDay()}.json`, { cache: 'no-store' });
	if (!response.ok) throw new Error('Request counter not available');
	return normalizeRequestCount(await response.json());
}


/**
 * Waits until the page content can be changed.
 * @returns {Promise<void>} Resolves when the document has been parsed.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function waitForDocument() {
	if (document.readyState !== 'loading') return Promise.resolve();
	return new Promise((resolve) => {
		document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
	});
}


/**
 * Shows the counter and switches to the limit version when the daily limit is reached.
 * @param {number} count - The number of requests used today.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function renderRequestCount(count) {
	document.documentElement.classList.toggle(LIMIT_REACHED_CLASS, count >= DAILY_REQUEST_LIMIT);
	document.getElementById('request-count').textContent = count;
	document.querySelector('[data-counter="live"]').hidden = false;
	document.querySelector('[data-counter="fallback"]').hidden = true;
}


/**
 * Reveals the content that waits for the counter.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function revealContent() {
	document.documentElement.classList.remove(COUNTER_PENDING_CLASS);
}


/**
 * Loads the counter and shows it.
 * If it cannot be read, the page keeps the general note about the daily limit.
 * @returns {Promise<void>} Resolves when the content is visible.
 * @category Stakeholder
 * @subcategory UI & Init
 */
async function loadRequestCount() {
	try {
		const count = await fetchRequestCount();
		await waitForDocument();
		renderRequestCount(count);
	} catch {
		await waitForDocument();
	} finally {
		revealContent();
	}
}


/**
 * Loads the counter again when the browser restores the page from its history.
 * @param {PageTransitionEvent} event - The page show event.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function handlePageShow(event) {
	if (event.persisted) loadRequestCount();
}


/**
 * Hides the content until the counter is known and loads the counter.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function initRequestCounter() {
	document.documentElement.classList.add(COUNTER_PENDING_CLASS);
	setTimeout(revealContent, COUNTER_WAIT_MS);
	window.addEventListener('pageshow', handlePageShow);
	loadRequestCount();
}


/**
 * Starts the counter, or shows the paused version while the automation is switched off.
 * @category Stakeholder
 * @subcategory UI & Init
 */
function initStakeholderPage() {
	if (AUTOMATION_ACTIVE) initRequestCounter();
	else document.documentElement.classList.add(AUTOMATION_PAUSED_CLASS);
}


initStakeholderPage();
