const firebaseConfig = window.joinFirebaseConfig;

if (!firebaseConfig) {
  throw new Error("Firebase config missing. Load scripts/firebaseConfig.js before scripts/db.js.");
}

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = firebase.database();


/**
 * Resolves once with the first reported auth state or, after the timeout, with the current user.
 * @param {function((firebase.User|null)): void} resolve - Receives the user or null.
 * @param {number} timeoutMs - Max wait time in milliseconds.
 * @returns {void}
 */
function observeFirebaseAuthOnce(resolve, timeoutMs) {
  let settled = false;
  let timer = null;
  /** Stops watching the auth state; replaced as soon as the listener is registered. */
  let unsubscribe = () => {};
  /** @param {firebase.User|null} user - Reported once, then listener and timer end. */
  const finish = (user) => {
    if (settled) return;
    settled = true;
    unsubscribe();
    if (timer) clearTimeout(timer);
    resolve(user || null);
  };
  unsubscribe = firebase.auth().onAuthStateChanged((user) => finish(user));
  timer = setTimeout(() => finish(firebase.auth().currentUser), timeoutMs);
}


/**
 * Waits until Firebase auth state has been restored or timeout is reached.
 * This avoids DB permission race conditions right after page navigation.
 * @param {number} [timeoutMs=2500] - Max wait time in milliseconds.
 * @returns {Promise<firebase.User|null>} Resolved auth user or null on timeout.
 */
window.waitForFirebaseAuthReady = function waitForFirebaseAuthReady(timeoutMs = 2500) {
  if (typeof firebase === "undefined" || typeof firebase.auth !== "function") {
    return Promise.resolve(null);
  }
  const currentUser = firebase.auth().currentUser;
  if (currentUser) return Promise.resolve(currentUser);
  return new Promise((resolve) => observeFirebaseAuthOnce(resolve, timeoutMs));
};



