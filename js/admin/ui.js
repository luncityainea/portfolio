/** Small UI toolkit shared by the admin pages. */
import { formatDateTime, initials } from "../utils.js";
import { initTheme } from "../ui.js";
import { signOutAdmin } from "./auth.js";

export function initAdminShell({ user, fb = null, demo = false, error = null } = {}) {
  initTheme();
  bindDialogs();
  bindSignOut(demo);
  if (fb && !error) void hydrateNavCounts(fb);

  if (demo) {
    document.querySelectorAll("[data-admin-name]").forEach((node) => {
      node.textContent = "Demo mode";
    });
    document.querySelectorAll("[data-admin-email]").forEach((node) => {
      node.textContent = "Firebase not configured";
    });
  }

  if (user) {
    document.querySelectorAll("[data-admin-email]").forEach((node) => {
      node.textContent = user.email || "signed in";
    });
    document.querySelectorAll("[data-admin-name]").forEach((node) => {
      node.textContent = user.displayName || "Administrator";
    });
    document.querySelectorAll("[data-admin-avatar]").forEach((node) => {
      node.textContent = initials(user.displayName || user.email || "A");
    });
    document.querySelectorAll("[data-admin-uid]").forEach((node) => {
      node.textContent = user.uid;
    });
    document.querySelectorAll("[data-admin-provider]").forEach((node) => {
      node.textContent = user.providerData?.[0]?.providerId || "password";
    });
  }

  const page = document.body.dataset.adminPage;
  if (page) {
    document.querySelectorAll(".admin-nav a[data-page]").forEach((link) => {
      if (link.dataset.page === page) link.setAttribute("aria-current", "page");
    });
  }

  renderSetup(demo, error);
  document.documentElement.classList.add("admin-ready");

  if (demo) {
    document.querySelectorAll("[data-requires-backend]").forEach((node) => {
      if (node instanceof HTMLButtonElement || node instanceof HTMLInputElement) {
        node.disabled = true;
      }
      node.setAttribute("aria-disabled", "true");
    });
  }
}

function bindDialogs() {
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    if (button.dataset.closeBound) return;
    button.dataset.closeBound = "1";
    button.addEventListener("click", (event) => {
      event.preventDefault();
      button.closest("dialog")?.close();
    });
  });

  document.querySelectorAll("dialog.admin-dialog").forEach((dialog) => {
    if (dialog.dataset.backdropBound) return;
    dialog.dataset.backdropBound = "1";
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
}

function bindSignOut(demo) {
  document.querySelectorAll("[data-signout]").forEach((button) => {
    if (demo) {
      button.hidden = true;
      return;
    }
    button.addEventListener("click", async () => {
      button.disabled = true;
      await signOutAdmin();
    });
  });
}

/**
 * Fill the sidebar counts with cheap aggregate queries. These are decorative,
 * so any failure (offline, missing index, rules) is ignored and the existing
 * numbers stay in place.
 */
async function hydrateNavCounts(fb) {
  const { fs, db } = fb;
  if (!fs?.getCountFromServer || !fs?.collection) return;

  const collections = ["projects", "posts", "books"];
  const snapshots = await Promise.all(
    collections.map((name) =>
      fs
        .getCountFromServer(fs.collection(db, name))
        .catch(() => null),
    ),
  );

  snapshots.forEach((snapshot, index) => {
    if (!snapshot) return;
    const count = snapshot.data().count;
    document
      .querySelectorAll(`[data-count-${collections[index]}]`)
      .forEach((node) => {
        node.textContent = String(count);
      });
  });

  // The timeline is one document holding an ordered array.
  if (fs.getDoc && fs.doc) {
    fs.getDoc(fs.doc(db, "content", "timeline"))
      .then((snapshot) => {
        const count = snapshot.exists()
          ? (snapshot.data().entries || []).length
          : 0;
        document.querySelectorAll("[data-count-timeline]").forEach((node) => {
          node.textContent = String(count);
        });
      })
      .catch(() => {});
  }
}

function renderSetup(demo, error) {
  const slot = document.getElementById("admin-setup");
  if (!slot) return;

  if (demo) {
    slot.innerHTML = `
      <div class="admin-alert admin-alert--warn" role="status">
        <strong>Backend not connected</strong>
        <p>Admin actions are disabled because Firebase is not configured yet.
        Add your project keys to <code>js/firebase-config.js</code>, then deploy
        <code>firestore.rules</code> and <code>storage.rules</code>. The exact
        commands are in <code>README.md</code>.</p>
      </div>`;
    return;
  }

  if (error) {
    slot.innerHTML = `
      <div class="admin-alert admin-alert--error" role="alert">
        <strong>Could not connect to Firebase</strong>
        <p>${String(error.message || error).replace(/[<>&]/g, "")}</p>
      </div>`;
  }
}

export function showToast(message, type = "success") {
  let stack = document.querySelector(".toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "toast-stack";
    stack.setAttribute("aria-live", "polite");
    document.body.append(stack);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  const icon =
    type === "error"
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>'
      : type === "info"
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m20 6-11 11-5-5"/></svg>';
  toast.innerHTML = `${icon}<span></span>`;
  toast.querySelector("span").textContent = message;
  stack.append(toast);

  window.setTimeout(() => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 220);
  }, type === "error" ? 6500 : 3800);
}

export function confirmDialog({
  title = "Are you sure?",
  message = "This cannot be undone.",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
} = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "admin-dialog admin-dialog--confirm";
    dialog.innerHTML = `
      <form method="dialog" class="admin-dialog__form">
        <div class="admin-dialog__body">
          <h2>${escapeText(title)}</h2>
          <p>${escapeText(message)}</p>
        </div>
        <div class="admin-dialog__foot">
          <button class="btn btn--ghost" value="cancel">${escapeText(cancelLabel)}</button>
          <button class="btn ${danger ? "btn--danger" : "btn--primary"}" value="confirm" autofocus>
            ${escapeText(confirmLabel)}
          </button>
        </div>
      </form>`;
    document.body.append(dialog);

    const finish = (result) => {
      resolve(result);
      dialog.close();
      dialog.remove();
    };

    dialog.querySelector('button[value="cancel"]').addEventListener("click", (event) => {
      event.preventDefault();
      finish(false);
    });
    dialog.querySelector('button[value="confirm"]').addEventListener("click", (event) => {
      event.preventDefault();
      finish(true);
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) finish(false);
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(false);
    });

    dialog.showModal();
  });
}

function escapeText(value) {
  const node = document.createElement("span");
  node.textContent = value;
  return node.innerHTML;
}

export function setButtonBusy(button, busy, busyLabel = "Working…") {
  if (!button) return;
  if (busy) {
    if (!button.dataset.idleHtml) button.dataset.idleHtml = button.innerHTML;
    button.disabled = true;
    button.dataset.busy = "true";
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span>${escapeText(busyLabel)}`;
  } else {
    button.disabled = false;
    delete button.dataset.busy;
    if (button.dataset.idleHtml) {
      button.innerHTML = button.dataset.idleHtml;
      delete button.dataset.idleHtml;
    }
  }
}

export function formatAdminDate(value) {
  if (!value) return "—";
  return formatDateTime(value);
}

export function emptyRow(colspan, message) {
  return `<tr><td colspan="${colspan}"><div class="table-empty">${escapeText(message)}</div></td></tr>`;
}

export function truncate(value, length = 70) {
  const text = String(value || "");
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}
