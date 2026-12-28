/**
 * @category Summary
 * @file summary-greeting-fit.js
 * Shrinks the greeting name until its longest word fits beside the cards
 */

const GREETING_NAME_MIN_FIT = 0.5;
const GREETING_FIT_PRECISION = 1000;

/**
 * Measures the width of the longest word of the name at full size.
 *
 * @category Summary
 * @param {HTMLElement} nameElement - Element that shows the user's name.
 * @returns {number} Width of the longest word in pixels, 0 while the name is hidden.
 */
function measureLongestNameWord(nameElement) {
    nameElement.style.setProperty("--name-fit", "1");
    nameElement.style.inlineSize = "min-content";
    const wordWidth = nameElement.getBoundingClientRect().width;
    nameElement.style.inlineSize = "";
    return wordWidth;
}

/**
 * Scales the whole name down when its longest word is wider than the greeting column.
 *
 * @category Summary
 * @returns {void}
 */
function fitGreetingName() {
    const nameElement = document.getElementById("user-name");
    const columnWidth = Math.floor(nameElement.parentElement.getBoundingClientRect().width);
    const wordWidth = measureLongestNameWord(nameElement);
    const isMeasurable = columnWidth > 0 && wordWidth > 0;
    const ratio = isMeasurable ? columnWidth / wordWidth : 1;
    const fit = Math.floor(ratio * GREETING_FIT_PRECISION) / GREETING_FIT_PRECISION;
    const clampedFit = Math.max(GREETING_NAME_MIN_FIT, Math.min(1, fit));
    nameElement.style.setProperty("--name-fit", String(clampedFit));
}

/**
 * Refits the name whenever the column width, the name or the loaded font changes.
 *
 * @category Summary
 * @returns {void}
 */
function initGreetingNameFit() {
    const nameElement = document.getElementById("user-name");
    if (!nameElement) return;
    new ResizeObserver(fitGreetingName).observe(nameElement.parentElement);
    new MutationObserver(fitGreetingName).observe(nameElement, { childList: true, characterData: true, subtree: true });
    document.fonts.ready.then(fitGreetingName);
}

initGreetingNameFit();
