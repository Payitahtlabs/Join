/**
 * @category Summary
 */

const SUMMARY_CACHE_KEY = "join_summary_cache_v1";
const SUMMARY_CACHE_TTL_MS = 15000;
let summaryRefreshListenersBound = false;

/**
 * Main initialization function for the summary page.
 * Fetches user information and tasks to render the initial dashboard state.
 *
 * @async
 * @category Summary
 * @subcategory Lifecycle
 * @returns {Promise<void>}
 */
async function loadSummary() {
    bindSummaryRefreshListeners();
    setGreeting();
    renderCachedSummary();
    showMobileGreetingIfNeeded();
    try {
        const userIdPromise = resolveActiveUserId();
        const tasksPromise = getTasks();
        const userId = await userIdPromise;
        const [userName, tasks] = await Promise.all([getUserName(userId), tasksPromise]);
        renderUserName(userName);
        renderSummary(tasks);
        writeSummaryCache({ userName, tasks, updatedAt: Date.now() });
        updateMobileGreetingName(userName);
    } catch {}
}

/**
 * Renders the cached user name and task numbers, if a fresh cache exists.
 * @returns {void}
 */
function renderCachedSummary() {
    const cachedSummary = readSummaryCache();
    if (!cachedSummary) return;
    renderUserName(cachedSummary.userName);
    renderSummary(cachedSummary.tasks);
}

/**
 * Reads cached summary payload from localStorage.
 *
 * @returns {{ userName: string, tasks: Object }|null} Cached summary payload or null.
 */
function readSummaryCache() {
    try {
        const raw = localStorage.getItem(SUMMARY_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        const updatedAt = Number(parsed.updatedAt || 0);
        if (!updatedAt || Date.now() - updatedAt > SUMMARY_CACHE_TTL_MS) return null;
        return {
            userName: typeof parsed.userName === "string" ? parsed.userName : "Guest",
            tasks: parsed.tasks && typeof parsed.tasks === "object" ? parsed.tasks : {},
        };
    } catch (error) {
        return null;
    }
}

/**
 * Writes summary payload into localStorage.
 * @param {{ userName: string, tasks: Object, updatedAt: number }} payload - Summary payload.
 * @returns {void}
 */
function writeSummaryCache(payload) {
    try {
        localStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify(payload || {}));
    } catch (error) {
        return;
    }
}

/**
 * Resolves the currently active user ID from a global context or session storage.
 *
 * @async
 * @category Summary
 * @subcategory Data Handling
 * @returns {Promise<string|null>} The active user ID or null if not found.
 */
async function resolveActiveUserId() {
    if (window.userContext?.resolveUserId) {
        return window.userContext.resolveUserId();
    }
    return sessionStorage.getItem('userId');
}

/**
 * Fetches all task data from the Firebase "tasks" reference.
 *
 * @async
 * @category Summary
 * @subcategory Data Handling
 * @returns {Promise<Object>} An object containing all tasks from the database.
 */
async function getTasks() {
    if (typeof window.waitForFirebaseAuthReady === "function") {
        await window.waitForFirebaseAuthReady();
    }
    const tasksRef = db.ref("tasks");
    try {
        const snapshot = await tasksRef.get();
        return snapshot.val() || {};
    } catch (error) {
        if (typeof window.waitForFirebaseAuthReady === "function") {
            await window.waitForFirebaseAuthReady();
        }
        const retrySnapshot = await tasksRef.get();
        return retrySnapshot.val() || {};
    }
}

/**
 * Registers listeners to refresh summary after returning to the page.
 * Handles bfcache restores and tab refocus without requiring manual reload.
 * @returns {void}
 */
function bindSummaryRefreshListeners() {
    if (summaryRefreshListenersBound) return;
    summaryRefreshListenersBound = true;

    window.addEventListener("pageshow", (event) => {
        if (event.persisted) loadSummary();
    });

    window.addEventListener("focus", () => {
        loadSummary();
    });

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") loadSummary();
    });
}

/**
 * Retrieves the name of a specific user from Firebase by their ID.
 *
 * @async
 * @category Summary
 * @subcategory Data Handling
 * @param {string} userId - The unique ID of the user to fetch.
 * @returns {Promise<string>} The user's name or "Guest" as a fallback.
 */
async function getUserName(userId) {
    if (!userId) return "Guest";
    const userRef = db.ref("users/" + userId);
    const snapshot = await userRef.get();
    return snapshot.val()?.name || "Guest";
}

/**
 * Displays the user's name in the designated HTML element.
 *
 * @category Summary
 * @subcategory UI Rendering
 * @param {string} name - The name to be rendered.
 * @returns {void}
 */
function renderUserName(name) {
    const nameElement = document.getElementById("user-name");
    nameElement.hidden = isGuestSessionActive();
    nameElement.innerText = name;
}

/**
 * Normalizes a stored task status for comparison.
 * @param {string} status - Stored status of a task.
 * @returns {string} Status in lower case without outer spaces.
 */
const normalizeStatus = (status) => String(status || "").trim().toLowerCase();

/**
 * Calculates task statistics by status and priority.
 *
 * @param {Object} tasks - The task object containing all tasks.
 * @returns {Object} An object with task counts by category.
 */
function calculateTaskStats(tasks) {
    const taskList = Object.values(tasks || {});
    return {
        totalTasks: taskList.length,
        todoCount: taskList.filter((t) => normalizeStatus(t.status) === "todo").length,
        inProgressCount: taskList.filter((t) => normalizeStatus(t.status) === "in-progress").length,
        doneCount: taskList.filter((t) => normalizeStatus(t.status) === "done").length,
        urgentCount: taskList.filter((t) => t.priority === "urgent").length,
        emailRequestCount: taskList.filter((t) => t.aiGenerated === true).length,
        feedbackCount: taskList.filter((t) => {
            const status = normalizeStatus(t.status);
            return status === "await-feedback" || status === "awaiting-feedback";
        }).length,
    };
}

/**
 * Calculates and renders task statistics to the UI.
 * Filters tasks by status and priority to update the dashboard counters.
 *
 * @category Summary
 * @subcategory UI Rendering
 * @param {Object} tasks - The task object containing all tasks.
 * @returns {void}
 */
function renderSummary(tasks) {
    const stats = calculateTaskStats(tasks);
    document.getElementById("total-tasks").innerText = stats.totalTasks;
    document.getElementById("todo-tasks").innerText = stats.todoCount;
    document.getElementById("inprogress-tasks").innerText = stats.inProgressCount;
    document.getElementById("done-tasks").innerText = stats.doneCount;
    document.getElementById("urgent-tasks").innerText = stats.urgentCount;
    document.getElementById("awaitFeedback-tasks").innerText = stats.feedbackCount;
    document.getElementById("email-requests").innerText = stats.emailRequestCount;
    renderNextDeadline(tasks);
}

/**
 * Determines the current time of day and displays an appropriate greeting.
 * Guests get an exclamation mark instead of a comma, since no name follows.
 *
 * @category Summary
 * @subcategory UI Rendering
 * @returns {void}
 */
function setGreeting() {
    const curHr = new Date().getHours();
    const period = curHr < 12 ? 'morning' : curHr < 17 ? 'afternoon' : 'evening';
    const ending = isGuestSessionActive() ? '!' : ',';
    document.getElementById("greet").textContent = `Good ${period}${ending}`;
}

/**
 * Finds the closest upcoming task deadline from all available tasks.
 *
 * @param {Object} tasks - The task object from Firebase.
 * @returns {Date|null} The closest upcoming deadline date or null if none found.
 */
function findClosestDeadline(tasks) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let closestDeadline = null;
    Object.values(tasks).forEach(task => {
        if (!task.dueDate) return;
        const taskDate = new Date(task.dueDate);
        taskDate.setHours(0, 0, 0, 0);
        if (taskDate >= today && (!closestDeadline || taskDate < closestDeadline)) {
            closestDeadline = taskDate;
        }
    });
    return closestDeadline;
}

/**
 * Finds the task object that matches a specific deadline date.
 *
 * @param {Object} tasks - The task object from Firebase.
 * @param {Date} deadline - The deadline date to match against.
 * @returns {Object|null} The matching task object or null if not found.
 */
function findTaskByDeadline(tasks, deadline) {
    return Object.values(tasks).find(task => {
        if (!task.dueDate) return false;
        const taskDate = new Date(task.dueDate);
        taskDate.setHours(0, 0, 0, 0);
        return taskDate.getTime() === deadline.getTime();
    }) || null;
}

/**
 * Renders the next upcoming deadline date into the designated HTML element.
 *
 * @param {Object} tasks - The task object from Firebase.
 * @returns {void}
 */
function renderNextDeadline(tasks) {
    const deadline = findClosestDeadline(tasks);
    const task = deadline ? findTaskByDeadline(tasks, deadline) : null;
    document.getElementById("next-deadline").innerText = task
        ? formatDeadline(task.dueDate)
        : "No upcoming deadlines";
}

/**
 * Formats a stored ISO date (YYYY-MM-DD) for display, e.g. "January 15, 2027".
 * Formats in UTC so the day does not shift in time zones west of UTC.
 *
 * @param {string} dueDate - The stored due date.
 * @returns {string} The formatted date.
 */
function formatDeadline(dueDate) {
    return new Date(dueDate).toLocaleDateString('en-US', {
        month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
    });
}

/** Reference to the visible greeting overlay, so updateMobileGreetingName can reach it. */
let _mobileGreetingOverlay = null;

const GREETING_FLAG_KEY = 'showGreeting';
const MOBILE_MAX_WIDTH = 992;

/**
 * Reads and clears the one-time greeting marker set at login.
 *
 * @returns {boolean} True when the greeting is due in this session.
 */
function consumeGreetingFlag() {
    const isDue = sessionStorage.getItem(GREETING_FLAG_KEY) === '1';
    sessionStorage.removeItem(GREETING_FLAG_KEY);
    return isDue;
}

/**
 * Shows the full-screen greeting once after login on mobile widths.
 * The dashboard fades in when the overlay starts fading out.
 *
 * @returns {void}
 */
function showMobileGreetingIfNeeded() {
    if (!consumeGreetingFlag() || window.innerWidth > MOBILE_MAX_WIDTH) return;
    const overlay = buildGreetingOverlay();
    setDashboardHidden(true);
    overlay.addEventListener('animationstart', () => setDashboardHidden(false), { once: true });
    overlay.addEventListener('animationend', () => removeGreetingOverlay(overlay), { once: true });
    document.body.appendChild(overlay);
    _mobileGreetingOverlay = overlay;
    requestAnimationFrame(() => overlay.classList.add('visible'));
}

/**
 * Builds the greeting overlay from the already rendered greeting and name.
 *
 * @returns {HTMLDivElement} The overlay element, not yet attached.
 */
function buildGreetingOverlay() {
    const isGuest = isGuestSessionActive();
    const overlay = document.createElement('div');
    overlay.className = 'mobile-greeting-overlay';
    overlay.classList.toggle('mobile-greeting-overlay--guest', isGuest);
    const greet = document.createElement('h2');
    greet.textContent = document.getElementById('greet').textContent;
    overlay.append(greet);
    if (!isGuest) overlay.append(buildOverlayName());
    return overlay;
}

/**
 * Builds the name line of the greeting overlay.
 *
 * @returns {HTMLSpanElement} The name element.
 */
function buildOverlayName() {
    const name = document.createElement('span');
    name.className = 'user-name overlay-name';
    name.textContent = document.getElementById('user-name').textContent;
    return name;
}

/**
 * Hides or reveals the summary content behind the greeting overlay.
 *
 * @param {boolean} isHidden - Whether the content should be hidden.
 * @returns {void}
 */
function setDashboardHidden(isHidden) {
    document.querySelectorAll('.summary-header, .dashboard-wrapper').forEach((element) => {
        element.classList.toggle('board-hidden', isHidden);
        element.classList.toggle('board-visible', !isHidden);
    });
}

/**
 * Removes the greeting overlay after its fade-out.
 *
 * @param {HTMLDivElement} overlay - The overlay to remove.
 * @returns {void}
 */
function removeGreetingOverlay(overlay) {
    overlay.remove();
    _mobileGreetingOverlay = null;
}

/**
 * Updates the name in the overlay while it is still visible,
 * e.g. when Firebase delivers the real name after "Guest".
 * @param {string} name - The final user name.
 * @returns {void}
 */
function updateMobileGreetingName(name) {
    if (!_mobileGreetingOverlay) return;
    const nameEl = _mobileGreetingOverlay.querySelector('.overlay-name');
    if (nameEl) nameEl.innerText = name;
}
