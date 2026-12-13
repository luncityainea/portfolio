/**
 * Progressive web app wiring.
 *
 * - registers the service worker and offers a reload when a new version is
 *   waiting
 * - surfaces the browser install prompt, with instructions on iOS
 * - shows an offline banner and asks for persistent storage
 * - registers periodic shell refreshes where the browser allows it
 *
 * Imported by js/main.js (public pages) and js/admin/auth.js (the studio).
 */
const INSTALL_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>';
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

let deferredPrompt = null;
let reloading = false;
let offlineBanner = null;
let registration = null;

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

const iOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function bannerStack() {
  let stack = document.querySelector("[data-pwa-banners]");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "pwa-stack";
    stack.dataset.pwaBanners = "";
    stack.setAttribute("role", "region");
    stack.setAttribute("aria-label", "App notifications");
    document.body.append(stack);
  }
  return stack;
}

function showBanner({
  id = "",
  title,
  message = "",
  tone = "info",
  actions = [],
  dismissible = false,
  autoHide = 0,
}) {
  const stack = bannerStack();
  if (id) {
    const existing = stack.querySelector(`[data-pwa-banner="${id}"]`);
    if (existing) return existing;
  }

  const banner = document.createElement("div");
  banner.className = `pwa-banner pwa-banner--${tone}`;
  if (id) banner.dataset.pwaBanner = id;

  const text = document.createElement("div");
  text.className = "pwa-banner__text";
  const heading = document.createElement("strong");
  heading.textContent = title;
  text.append(heading);
  if (message) {
    const body = document.createElement("span");
    body.textContent = message;
    text.append(body);
  }
  banner.append(text);

  if (actions.length || dismissible) {
    const wrap = document.createElement("div");
    wrap.className = "pwa-banner__actions";

    actions.forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `btn btn--${action.variant || "ghost"} btn--sm`;
      button.textContent = action.label;
      button.addEventListener("click", () => {
        action.onClick?.(banner);
      });
      wrap.append(button);
    });

    if (dismissible) {
      const close = document.createElement("button");
      close.type = "button";
      close.className = "pwa-banner__close";
      close.setAttribute("aria-label", "Dismiss");
      close.title = "Dismiss";
      close.innerHTML = CLOSE_ICON;
      close.addEventListener("click", () => banner.remove());
      wrap.append(close);
    }

    banner.append(wrap);
  }

  stack.append(banner);
  if (autoHide) {
    window.setTimeout(() => banner.remove(), autoHide);
  }
  return banner;
}

function applyUpdate(worker) {
  if (!worker || reloading) return;
  // The new worker calls skipWaiting() itself; this also covers older workers
  // that are still waiting. controllerchange below reloads the page with the
  // new shell, so no manual hard refresh is ever needed.
  reloading = true;
  worker.postMessage({ type: "SKIP_WAITING" });
  window.setTimeout(() => window.location.reload(), 2500);
}

function installInstructions() {
  if (iOS()) {
    return "Tap the Share button, then choose “Add to Home Screen”.";
  }
  if (/firefox/i.test(navigator.userAgent)) {
    return "Open the browser menu and choose “Install” or “Add to Home screen”.";
  }
  return "Open the browser menu and choose “Install app”.";
}

async function promptInstall() {
  if (standalone()) return;

  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") {
      showBanner({
        id: "installing",
        title: "Installing luncity Ainea",
        message: "The app will open from your home screen or launcher.",
        tone: "accent",
        autoHide: 6000,
      });
    }
    return;
  }

  if (iOS()) {
    showBanner({
      id: "ios-install",
      title: "Install on iPhone or iPad",
      message: "Tap the Share button, then choose “Add to Home Screen”.",
      dismissible: true,
    });
    return;
  }

  showBanner({
    id: "install-help",
    title: "Install this app",
    message: installInstructions(),
    dismissible: true,
  });
}

export function mountInstallButtons() {
  if (standalone()) return;

  const containers = document.querySelectorAll(
    ".nav-actions, .admin-side__actions",
  );
  containers.forEach((container) => {
    if (container.querySelector("[data-install-app]")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "icon-btn";
    button.dataset.installApp = "";
    button.setAttribute("aria-label", "Install app");
    button.title = "Install app";
    button.innerHTML = INSTALL_ICON;
    button.addEventListener("click", promptInstall);

    const themeToggle = container.querySelector("[data-theme-toggle]");
    if (themeToggle && themeToggle.parentElement === container) {
      container.insertBefore(button, themeToggle);
    } else {
      container.append(button);
    }
  });
}

function removeInstallButtons() {
  document.querySelectorAll("[data-install-app]").forEach((node) => node.remove());
  document
    .querySelectorAll('[data-pwa-banner="ios-install"], [data-pwa-banner="install-help"]')
    .forEach((node) => node.remove());
}

function setupInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    removeInstallButtons();
    showBanner({
      id: "installed",
      title: "Installed",
      message: "Open luncity Ainea from your home screen or app launcher.",
      tone: "accent",
      autoHide: 6000,
    });
  });
}

function setupNetworkBanner() {
  window.addEventListener("offline", () => {
    if (offlineBanner) return;
    offlineBanner = showBanner({
      id: "offline",
      title: "You are offline",
      message: "Pages you have already visited stay available.",
      tone: "offline",
    });
  });

  window.addEventListener("online", () => {
    offlineBanner?.remove();
    offlineBanner = null;
    showBanner({
      id: "online",
      title: "Back online",
      message: "Everything is up to date again.",
      tone: "accent",
      autoHide: 3500,
    });
  });

  if (navigator.onLine === false) {
    offlineBanner = showBanner({
      id: "offline",
      title: "You are offline",
      message: "Pages you have already visited stay available.",
      tone: "offline",
    });
  }
}

function watchRegistration(activeRegistration) {
  if (activeRegistration.waiting && navigator.serviceWorker.controller) {
    applyUpdate(activeRegistration.waiting);
  }

  activeRegistration.addEventListener("updatefound", () => {
    const worker = activeRegistration.installing;
    if (!worker) return;
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" && navigator.serviceWorker.controller) {
        applyUpdate(worker);
      }
    });
  });
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (location.protocol !== "https:" && !local) return;

  // A page that was already controlled is running the old shell; when a new
  // worker takes over we reload once so HTML, CSS and JS all match. The very
  // first install never reloads — the page was just fetched from the network.
  let controlled = Boolean(navigator.serviceWorker.controller);

  try {
    registration = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    watchRegistration(registration);

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!controlled) {
        controlled = true;
        return;
      }
      reloading = true;
      window.location.reload();
    });

    let lastCheck = 0;
    const checkForUpdates = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastCheck < 60 * 1000) return;
      lastCheck = Date.now();
      registration?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", checkForUpdates);
    window.addEventListener("focus", checkForUpdates);
    window.setInterval(checkForUpdates, 5 * 60 * 1000);
    window.setTimeout(checkForUpdates, 1500);

    registerPeriodicSync();
  } catch (error) {
    console.warn("[pwa] Service worker registration failed:", error);
  }
}

async function registerPeriodicSync() {
  try {
    const ready = await navigator.serviceWorker.ready;
    if (!("periodicSync" in ready)) return;
    const permission = await navigator.permissions.query({
      name: "periodic-background-sync",
    });
    if (permission.state !== "granted") return;
    await ready.periodicSync.register("refresh-shell", {
      minInterval: 24 * 60 * 60 * 1000,
    });
  } catch {
    /* Not supported, or the app has not been installed yet. */
  }
}

async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return;
  try {
    if (await navigator.storage.persisted()) return;
    await navigator.storage.persist();
  } catch {
    /* Storage pressure still evicts least-recently-used data. */
  }
}

function init() {
  mountInstallButtons();
  setupInstallPrompt();
  setupNetworkBanner();
  registerServiceWorker();
  window.setTimeout(requestPersistentStorage, 5000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init, { once: true });
} else {
  init();
}
