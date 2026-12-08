/**
 * Firebase configuration.
 *
 * Replace the placeholders below with the values from:
 *   Firebase console → Project settings → General → Your apps → SDK setup
 *
 * A Firebase web config is not a secret — it identifies your project to the
 * browser. Your data is protected by firestore.rules and storage.rules, so
 * make sure those are deployed before you publish anything.
 *
 * While the placeholders are untouched the site runs in "demo mode" with the
 * sample content in js/data/sample.js. No network calls are made.
 */

export const firebaseConfig = {
  apiKey: "REPLACE_WITH_API_KEY",
  authDomain: "REPLACE_WITH_PROJECT.firebaseapp.com",
  projectId: "REPLACE_WITH_PROJECT",
  storageBucket: "REPLACE_WITH_PROJECT.appspot.com",
  messagingSenderId: "REPLACE_WITH_SENDER_ID",
  appId: "REPLACE_WITH_APP_ID",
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
