/**
 * Firebase configuration for the `luncity` project.
 *
 * These values identify the project to the browser and come from:
 *   Firebase console → Project settings → General → Your apps → SDK setup
 *
 * A Firebase web config is not a secret — it identifies your project to the
 * browser. Your data is protected by firestore.rules and storage.rules, so
 * make sure those are deployed before you publish anything.
 *
 * If these are left as `REPLACE_WITH_…` placeholders the site runs in "demo
 * mode" with the sample content in js/data/sample.js. No network calls are
 * made.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyB8YpfARFwA3cbi4c5iAmCRhtIgenpKSWQ",
  authDomain: "luncity.firebaseapp.com",
  projectId: "luncity",
  storageBucket: "luncity.firebasestorage.app",
  messagingSenderId: "483024793034",
  appId: "1:483024793034:web:d76f81563a1193a06cb333",
};

/**
 * Only these accounts may write to Firestore / Storage.
 * Keep this list in sync with the `isAdmin()` helper in:
 *   firestore.rules
 *   storage.rules
 *
 * After deploying, sign in once with Google, open the admin dashboard and
 * copy the UID shown under "Account" to use the UID rules instead of email
 * (see README → Hardening admin access).
 */
export const ADMIN_EMAILS = ["luncityainea@gmail.com"];
