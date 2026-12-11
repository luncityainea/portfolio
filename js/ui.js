/** Navigation, theme, contact form and other site-wide behaviour. */
import { site } from "./site.js";
import { copyText } from "./utils.js";

const THEME_KEY = "portfolio-theme";

export function applyTheme(theme, { persist = true } = {}) {
  document.documentElement.dataset.theme = theme;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* private mode — theme still applies for this visit */
    }
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "light" ? "#f7f7f4" : "#0a0c0f");
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    const isLight = theme === "light";
    button.setAttribute("aria-pressed", String(isLight));
    button.setAttribute(
      "aria-label",
      isLight ? "Switch to dark theme" : "Switch to light theme",
    );
    button.title = isLight ? "Switch to dark theme" : "Switch to light theme";
  });
}

export function initTheme() {
  const buttons = document.querySelectorAll("[data-theme-toggle]");
  if (!buttons.length) return;

  let stored = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    /* ignore */
  }
  let current =
    stored ||
    (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
  applyTheme(current, { persist: false });

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      current = current === "light" ? "dark" : "light";
      stored = current; // an explicit choice wins over later OS changes
      applyTheme(current);
    });
  });

  // Follow the OS only while the visitor has not chosen explicitly.
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const syncWithSystem = (event) => {
    if (stored) return;
    current = event.matches ? "light" : "dark";
    applyTheme(current, { persist: false });
  };
  media.addEventListener?.("change", syncWithSystem);
}

function initHeader() {
  const header = document.querySelector(".site-header");
  if (header) {
    const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  const toggle = document.querySelector("[data-menu-toggle]");
  const links = document.querySelector(".nav-links");
  if (!toggle || !links) return;

  const setOpen = (open) => {
    links.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };

  toggle.addEventListener("click", () => {
    setOpen(toggle.getAttribute("aria-expanded") !== "true");
  });

  links.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => setOpen(false));
  });

  document.addEventListener("click", (event) => {
    if (!links.classList.contains("is-open")) return;
    if (links.contains(event.target) || toggle.contains(event.target)) return;
    setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  window.matchMedia("(min-width: 861px)").addEventListener?.("change", (event) => {
    if (event.matches) setOpen(false);
  });
}

function markCurrentPage() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/index.html";
  const page = path.endsWith("/")
    ? `${path}index.html`
    : path.includes("blog-post")
      ? "/blog.html"
      : path;
  const map = {
    "/blog.html": "/blog.html",
    "/blog-post.html": "/blog.html",
    "/books.html": "/books.html",
  };
  const target = map[page];
  if (!target) return;
  document.querySelectorAll(".nav-links a").forEach((link) => {
    if (link.getAttribute("href") === target) link.setAttribute("aria-current", "page");
  });
}

function initContact() {
  const form = document.getElementById("contact-form");
  const status = document.getElementById("contact-status");

  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const name = form.elements.namedItem("name")?.value.trim() || "Someone";
      const email = form.elements.namedItem("email")?.value.trim() || "";
      const message = form.elements.namedItem("message")?.value.trim() || "";

      const subject = encodeURIComponent(`Portfolio inquiry from ${name}`);
      const body = encodeURIComponent(
        `${message}\n\n—\n${name}\n${email}`,
      );
      window.location.href = `mailto:${site.email}?subject=${subject}&body=${body}`;

      if (status) {
        status.hidden = false;
        status.textContent =
          "Opening your email client… if nothing happens, copy the address above.";
      }
    });
  }

  document.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", async () => {
      await copyText(site.email);
      const original = button.getAttribute("aria-label") || button.textContent;
      button.classList.add("is-copied");
      if (status) {
        status.hidden = false;
        status.textContent = `Copied ${site.email} to your clipboard.`;
      }
      button.setAttribute("aria-label", "Email address copied");
      window.setTimeout(() => {
        button.classList.remove("is-copied");
        button.setAttribute("aria-label", original);
      }, 1800);
    });
  });
}

function initExternalLinks() {
  document.querySelectorAll('a[href^="http"]').forEach((link) => {
    if (link.hostname && link.hostname !== window.location.hostname) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  });
}

export function initChrome() {
  initTheme();
  initHeader();
  markCurrentPage();
  initContact();
  initExternalLinks();

  document.querySelectorAll("[data-year]").forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });
}
