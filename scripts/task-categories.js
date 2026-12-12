/**
 * @category Board
 * @file task-categories.js
 * Task categories: stored IDs, display labels and the fallback category.
 */

/** All valid task categories in dropdown order. @type {string[]} */
const TASK_CATEGORIES = ['user-story', 'technical-task', 'bug'];

/** Category for tasks without a valid category. @type {string} */
const DEFAULT_TASK_CATEGORY = 'user-story';

/** Display label per task category. @type {Object<string, string>} */
const TASK_CATEGORY_LABELS = {
    'user-story': 'User Story',
    'technical-task': 'Technical Task',
    'bug': 'Bug'
};

/**
 * Returns the stored category if it is known, otherwise the fallback category.
 * @param {string} category - Category ID from the database.
 * @returns {string} A valid category ID.
 */
function resolveTaskCategory(category) {
    return TASK_CATEGORIES.includes(category) ? category : DEFAULT_TASK_CATEGORY;
}
