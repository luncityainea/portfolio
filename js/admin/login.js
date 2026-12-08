/** Admin sign-in page. */
import {
  authErrorMessage,
  currentUser,
  getContext,
  isAdminUser,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} from "./auth.js";

const form = document.getElementById("login-form");
const status = document.getElementById("login-status");
const emailInput = document.getElementById("login-email");
const passwordInput = document.getElementById("login-password");
const submitButton = document.getElementById("login-submit");
const googleButton = document.getElementById("login-google");
const forgotButton = document.getElementById("login-forgot");

const params = new URLSearchParams(window.location.search);

function safeNext(value) {
  if (!value || !value.startsWith("/admin/") || value.startsWith("//")) {
    return "/admin/";
  }
  return value;
}

const nextUrl = safeNext(params.get("next"));

function showStatus(message, type = "info") {
  if (!status) return;
  status.textContent = message;
  status.className = `login-status login-status--${type}`;
}

function clearStatus() {
  if (!status) return;
  status.textContent = "";
  status.className = "login-status";
}

function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.idleHtml ||= button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span>${label}`;
  } else {
    button.disabled = false;
    if (button.dataset.idleHtml) {
      button.innerHTML = button.dataset.idleHtml;
      delete button.dataset.idleHtml;
    }
  }
}

function setFormDisabled(disabled) {
  [emailInput, passwordInput, submitButton, googleButton, forgotButton].forEach(
    (node) => {
      if (node) node.disabled = disabled;
    },
  );
}

async function boot() {
  const ctx = await getContext();

  if (!ctx.configured) {
    showStatus(
      "Demo mode: Firebase is not configured yet. Add your project keys to js/firebase-config.js to enable sign-in.",
      "info",
    );
    setFormDisabled(true);
    return;
  }

  if (ctx.error) {
    showStatus(authErrorMessage(ctx.error), "error");
    setFormDisabled(true);
    return;
  }

  const existing = await currentUser(ctx.fb);
  if (existing) {
    if (await isAdminUser(existing)) {
      window.location.replace(nextUrl);
      return;
    }
    await ctx.fb.authMod.signOut(ctx.fb.auth).catch(() => {});
  }

  if (params.get("error") === "unauthorized") {
    showStatus(
      "That account is not on the admin allowlist. Sign in with an authorised account.",
      "error",
    );
  }

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    clearStatus();
    setBusy(submitButton, true, "Signing in…");
    try {
      await signInWithEmail(emailInput.value.trim(), passwordInput.value);
      window.location.replace(nextUrl);
    } catch (error) {
      console.error("[login]", error);
      showStatus(authErrorMessage(error), "error");
      setBusy(submitButton, false);
    }
  });

  googleButton?.addEventListener("click", async () => {
    clearStatus();
    setBusy(googleButton, true, "Opening Google…");
    try {
      await signInWithGoogle();
      window.location.replace(nextUrl);
    } catch (error) {
      console.error("[login]", error);
      showStatus(authErrorMessage(error), "error");
      setBusy(googleButton, false);
    }
  });

  forgotButton?.addEventListener("click", async () => {
    const email = emailInput?.value.trim();
    if (!email) {
      showStatus("Enter your email address first, then choose reset.", "info");
      emailInput?.focus();
      return;
    }
    clearStatus();
    setBusy(forgotButton, true, "Sending…");
    try {
      await sendPasswordReset(email);
      showStatus(`Password reset email sent to ${email}.`, "success");
    } catch (error) {
      showStatus(authErrorMessage(error), "error");
    } finally {
      setBusy(forgotButton, false);
    }
  });
}

boot();
