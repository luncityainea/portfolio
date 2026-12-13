/** Shared helpers for the desktop apps. */
import { icon } from "../icons.js";
import { escapeHtml } from "../../utils.js";

export { icon, escapeHtml };

export function notify(message, tone = "info") {
  document.dispatchEvent(
    new CustomEvent("desktop:toast", { detail: { message, tone } }),
  );
}

export function safeUrl(value = "") {
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function ext(url) {
  return safeUrl(url)
    ? `target="_blank" rel="noopener noreferrer"`
    : "";
}

export function emptyState(title, text, iconName = "info") {
  return `
    <div class="dx-empty">
      <span class="dx-empty__icon">${icon(iconName)}</span>
      <strong>${escapeHtml(title)}</strong>
      <p>${escapeHtml(text)}</p>
    </div>
  `;
}

export function tagList(tags = [], className = "dx-tag") {
  return tags
    .filter(Boolean)
    .map((tag) => `<span class="${className}">${escapeHtml(tag)}</span>`)
    .join("");
}

export function dataBanner(data) {
  if (!data?.errors) return "";
  const failures = Object.entries(data.errors)
    .filter(([, error]) => error)
    .map(([key]) => key);
  if (!failures.length) return "";
  return `<div class="dx-banner dx-banner--warn">
    ${icon("warning")}
    <span>Some live content could not load (${escapeHtml(failures.join(", "))}). Showing what is available.</span>
  </div>`;
}

/** One-time image fallback registration for dynamically rendered content. */
export function hydrateImages(root) {
  root.querySelectorAll("img[data-fallback]").forEach((img) => {
    if (img.dataset.hydrated) return;
    img.dataset.hydrated = "1";
    img.addEventListener(
      "error",
      () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = "1";
        img.src = img.dataset.fallback || "/assets/projects/placeholder.svg";
        img.classList.add("is-fallback");
      },
      { once: true },
    );
  });
}

/** Relative link to the desktop shell, used for copy-link actions. */
export function desktopUrl(route = {}) {
  const params = new URLSearchParams();
  Object.entries(route).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  const query = params.toString();
  return `${window.location.origin}/${query ? `?${query}` : ""}`;
}

export function bootConsole() {
  const stamp = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
  return `luncity desktop · ${stamp}`;
}
