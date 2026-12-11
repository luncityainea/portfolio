/**
 * Shared Firebase bootstrap.
 *
 * The SDK is imported dynamically so that the public site still works (with
 * sample content) before Firebase is configured, or if the CDN is unreachable.
 *
 * Usage:
 *   const fb = await firebaseReady;
 *   if (!fb) { ...demo mode... }
 *   const { db, fs } = fb;            // fs = firestore module namespace
 *   fs.getDocs(fs.collection(db, "projects"));
 */
import { firebaseConfig } from "./firebase-config.js";

const SDK_VERSION = "10.12.2";
const CDN = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;

const looksConfigured = (config) =>
  Boolean(config.apiKey && config.projectId) &&
  !/REPLACE/i.test(config.apiKey) &&
  !/REPLACE/i.test(config.projectId) &&
  !/^your-project$/i.test(config.projectId);

export const isFirebaseConfigured = looksConfigured(firebaseConfig);

/** Populated if the dynamic SDK import or initializeApp() throws. */
export let firebaseInitError = null;

async function initFirebase() {
  if (!isFirebaseConfigured) return null;

  try {
    const [appMod, authMod, fsMod, storageMod] = await Promise.all([
      import(`${CDN}/firebase-app.js`),
      import(`${CDN}/firebase-auth.js`),
      import(`${CDN}/firebase-firestore.js`),
      import(`${CDN}/firebase-storage.js`),
    ]);

    const app = appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);

    // Keep Firestore documents in IndexedDB so content and the studio stay
    // usable offline after the first visit. Fall back to memory when the
    // browser blocks persistent storage (private mode, for example).
    let db;
    try {
      db = fsMod.initializeFirestore(app, {
        localCache: fsMod.persistentLocalCache({
          tabManager: fsMod.persistentMultipleTabManager(),
        }),
      });
    } catch (error) {
      console.warn(
        "[firebase] Persistent cache unavailable, using memory cache:",
        error,
      );
      db = fsMod.getFirestore(app);
    }

    const storage = storageMod.getStorage(app);

    // Keep sessions across reloads on shared devices for a little longer than
    // the default, and only in this browser.
    try {
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    } catch (error) {
      console.warn("[firebase] Could not set auth persistence:", error);
    }

    return { app, auth, db, storage, appMod, authMod, fs: fsMod, st: storageMod };
  } catch (error) {
    firebaseInitError = error;
    console.error("[firebase] Initialisation failed:", error);
    return null;
  }
}

/** Resolves to the Firebase context, or null in demo mode / on failure. */
export const firebaseReady = initFirebase();
