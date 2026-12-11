/**
 * Admin authentication.
 *
 * Sign-in is restricted to the email allowlist in js/firebase-config.js and,
 * optionally, any account with the custom claim `admin: true`.
 */
import "../pwa.js";
import { ADMIN_EMAILS } from "../firebase-config.js";
import {
  firebaseReady,
  firebaseInitError,
  isFirebaseConfigured,
} from "../firebase.js";

export const authReady = isFirebaseConfigured;

function allowedEmails() {
  return ADMIN_EMAILS.map((email) => String(email).trim().toLowerCase()).filter(
    Boolean,
  );
}

export async function isAdminUser(user) {
  if (!user) return false;
  if (allowedEmails().includes(String(user.email || "").toLowerCase())) return true;
  try {
    const token = await user.getIdTokenResult();
    return token?.claims?.admin === true;
  } catch {
    return false;
  }
}

export async function getContext() {
  if (!isFirebaseConfigured) {
    return { fb: null, configured: false, error: null };
  }
  const fb = await firebaseReady;
  if (!fb) {
    return {
      fb: null,
      configured: true,
      error:
        firebaseInitError ||
        new Error(
          "The Firebase SDK could not be loaded. Check your network and configuration.",
        ),
    };
  }
  return { fb, configured: true, error: null };
}

export async function currentUser(fb) {
  if (!fb) return null;
  if (fb.auth.currentUser) return fb.auth.currentUser;

  return new Promise((resolve) => {
    const unsubscribe = fb.authMod.onAuthStateChanged(
      fb.auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      },
    );
  });
}

/**
 * Guard an admin page. Redirects to the login page when needed and resolves to
 * `{ user, fb }` when the visitor is allowed to continue.
 */
export async function requireAdmin({ redirect = true } = {}) {
  const ctx = await getContext();

  if (!ctx.configured) {
    return { user: null, fb: null, demo: true, configured: false };
  }
  if (ctx.error) {
    return { user: null, fb: null, configured: true, error: ctx.error };
  }

  const user = await currentUser(ctx.fb);

  if (!user) {
    if (redirect) {
      const next = `${window.location.pathname}${window.location.search}`;
      window.location.replace(
        `/admin/login.html?next=${encodeURIComponent(next)}`,
      );
    }
    return { user: null, fb: ctx.fb, redirecting: true };
  }

  if (!(await isAdminUser(user))) {
    await ctx.fb.authMod.signOut(ctx.fb.auth).catch(() => {});
    if (redirect) window.location.replace("/admin/login.html?error=unauthorized");
    return { user: null, fb: ctx.fb, unauthorized: true };
  }

  return { user, fb: ctx.fb, configured: true };
}

/* -------------------------------------------------------------------------- */
/* Login helpers                                                              */
/* -------------------------------------------------------------------------- */

export const AUTH_ERRORS = {
  "auth/invalid-email": "That email address does not look valid.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/user-not-found": "No account exists with that email.",
  "auth/wrong-password": "The email or password is incorrect.",
  "auth/invalid-credential": "The email or password is incorrect.",
  "auth/too-many-requests": "Too many attempts. Wait a minute and try again.",
  "auth/network-request-failed": "Network error. Check your connection.",
  "auth/popup-closed-by-user": "The Google sign-in popup was closed early.",
  "auth/popup-blocked": "Your browser blocked the sign-in popup.",
  "auth/operation-not-allowed":
    "This sign-in method is disabled in the Firebase console.",
  "auth/unauthorized-domain":
    "This domain is not authorised for Firebase Auth. Add it in the console.",
};

export function authErrorMessage(error) {
  if (!error) return "Something went wrong. Try again.";
  if (error.code === "not-admin") {
    return "That account is not on the admin allowlist. Check ADMIN_EMAILS in js/firebase-config.js.";
  }
  return AUTH_ERRORS[error.code] || error.message || "Sign-in failed.";
}

export async function signInWithEmail(email, password) {
  const ctx = await getContext();
  if (!ctx.fb) throw ctx.error || new Error("Firebase is not configured.");

  const credential = await ctx.fb.authMod.signInWithEmailAndPassword(
    ctx.fb.auth,
    email,
    password,
  );

  if (!(await isAdminUser(credential.user))) {
    await ctx.fb.authMod.signOut(ctx.fb.auth).catch(() => {});
    const error = new Error("Account is not allowed");
    error.code = "not-admin";
    throw error;
  }

  return credential.user;
}

export async function signInWithGoogle() {
  const ctx = await getContext();
  if (!ctx.fb) throw ctx.error || new Error("Firebase is not configured.");

  const provider = new ctx.fb.authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const credential = await ctx.fb.authMod.signInWithPopup(
    ctx.fb.auth,
    provider,
  );

  if (!(await isAdminUser(credential.user))) {
    await ctx.fb.authMod.signOut(ctx.fb.auth).catch(() => {});
    const error = new Error("Account is not allowed");
    error.code = "not-admin";
    throw error;
  }

  return credential.user;
}

export async function sendPasswordReset(email) {
  const ctx = await getContext();
  if (!ctx.fb) throw ctx.error || new Error("Firebase is not configured.");
  await ctx.fb.authMod.sendPasswordResetEmail(ctx.fb.auth, email);
}

export async function signOutAdmin({ redirect = true } = {}) {
  const ctx = await getContext();
  if (ctx.fb) await ctx.fb.authMod.signOut(ctx.fb.auth).catch(() => {});
  if (redirect) window.location.replace("/admin/login.html");
}
