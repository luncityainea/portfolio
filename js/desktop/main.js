/**
 * Desktop shell entry point.
 *
 * Boots the Windows 11 inspired desktop: wallpaper, icons, window manager,
 * taskbar, start menu, search, quick settings and the URL <-> window bridge.
 */
import "../pwa.js";
import { mountInstallButtons } from "../pwa.js";
import { applyTheme } from "../ui.js";
import { icon } from "./icons.js";
import {
  buildSearchIndex,
  loadDesktopData,
  profile,
  sampleDesktopData,
} from "./data.js";
import { WindowManager } from "./window-manager.js";
import about from "./apps/about.js";
import explorer from "./apps/explorer.js";
import vscode from "./apps/vscode.js";
import blog from "./apps/blog.js";
import books from "./apps/books.js";
import terminal from "./apps/terminal.js";
import resume from "./apps/resume.js";
import contact from "./apps/contact.js";
import typing from "./apps/typing.js";
import kanban from "./apps/kanban.js";
import scan from "./apps/scan.js";
import snake from "./apps/snake.js";
import { escapeHtml } from "./apps/shared.js";

const APPS = [
  about,
  explorer,
  vscode,
  blog,
  books,
  terminal,
  resume,
  contact,
  typing,
  kanban,
  scan,
  snake,
];
const APP_MAP = new Map(APPS.map((app) => [app.id, app]));
const APP_LABELS = {
  about: "About Me",
  projects: "Projects",
  code: "VS Code",
  blog: "Writing",
  books: "Books",
  terminal: "Terminal",
  resume: "Résumé",
  contact: "Contact",
  typing: "Luntyping",
  kanban: "Lunkanban",
  scan: "LunScan",
  snake: "Snake",
};

const PINNED = ["about", "projects", "code", "blog", "terminal", "typing", "kanban", "scan", "snake"];
const START_PINNED = [
  "about",
  "projects",
  "code",
  "blog",
  "books",
  "terminal",
  "resume",
  "contact",
  "typing",
  "kanban",
  "scan",
  "snake",
];

const DESKTOP_ICONS = [
  { app: "about", label: "About Me", icon: "about", tint: "brass" },
  { app: "projects", label: "Projects", icon: "explorer", tint: "amber" },
  { app: "code", label: "VS Code", icon: "vscode", tint: "cream" },
  { app: "blog", label: "Writing", icon: "blog", tint: "green" },
  { app: "books", label: "Books", icon: "books", tint: "olive" },
  { app: "typing", label: "Luntyping", icon: "typing", tint: "amber" },
  { app: "kanban", label: "Lunkanban", icon: "kanban", tint: "olive" },
  { app: "scan", label: "LunScan", icon: "scan", tint: "cream" },
  { app: "snake", label: "Snake", icon: "snake", tint: "green" },
  { app: "terminal", label: "Terminal", icon: "terminal", tint: "slate" },
  { app: "resume", label: "Resume.pdf", icon: "resume", tint: "rose" },
  { href: profile.github, label: "GitHub", icon: "github", tint: "slate", external: true },
  { href: profile.linkedin, label: "LinkedIn", icon: "linkedin", tint: "brass", external: true },
];

const HASH_ROUTES = {
  work: { app: "projects" },
  projects: { app: "projects" },
  about: { app: "about" },
  contact: { app: "contact" },
  writing: { app: "blog" },
  blog: { app: "blog" },
  books: { app: "books" },
  terminal: { app: "terminal" },
  typing: { app: "typing" },
  kanban: { app: "kanban" },
  scan: { app: "scan" },
  lunscan: { app: "scan" },
  snake: { app: "snake" },
};

const $ = (selector, root = document) => root.querySelector(selector);
const mobileQuery = window.matchMedia("(max-width: 767px)");
const isMobile = () => mobileQuery.matches;

let currentData = { projects: [], posts: [], books: [], timeline: [], loading: true };
let manager = null;
let searchItems = [];
let urlLocked = false;
let startQuery = "";

/* -------------------------------------------------------------------------- */
/* URL <-> route                                                              */
/* -------------------------------------------------------------------------- */

function routeFromLocation() {
  const params = new URLSearchParams(window.location.search);
  let app = params.get("app");
  const post = params.get("post") || "";
  const project = params.get("project") || "";
  const book = params.get("book") || "";
  const file = params.get("file") || "";
  const group = params.get("group") || "";
  const tag = params.get("tag") || "";
  const page = params.get("page") || "";

  if (!app) {
    if (post) app = "blog";
    else if (project) app = "projects";
    else if (book) app = "books";
    else if (file) app = "code";
  }

  if (!app && window.location.hash) {
    const hash = decodeURIComponent(window.location.hash.replace(/^#\/?/, "")).toLowerCase();
    if (HASH_ROUTES[hash]) return { ...HASH_ROUTES[hash] };
  }

  if (!app || !APP_MAP.has(app)) return null;

  const route = { app };
  if (app === "blog" && post) route.post = post;
  if (app === "blog" && tag) route.tag = tag;
  if (app === "projects" && project) route.project = project;
  if (app === "projects" && group && group !== "all") route.group = group;
  if (app === "books" && book) route.book = book;
  if (app === "typing" && page) route.page = page;
  if (app === "code") {
    if (project) route.project = project;
    else if (post) route.post = post;
    else if (file) route.file = file;
  }
  return route;
}

function serializeRoute(route) {
  const params = new URLSearchParams();
  const app = route?.app;
  const isDefaultProjects =
    app === "projects" &&
    !route.project &&
    (!route.group || route.group === "all");

  if (app && !isDefaultProjects) params.set("app", app);
  if (route?.post) params.set("post", route.post);
  if (route?.project) params.set("project", route.project);
  if (route?.book) params.set("book", route.book);
  if (route?.page && route?.app === "typing") params.set("page", route.page);
  if (route?.file) params.set("file", route.file);
  if (route?.group && route.group !== "all") params.set("group", route.group);
  if (route?.tag) params.set("tag", route.tag);
  if (app && app !== "projects" && !params.get("app")) params.set("app", app);
  const query = params.toString();
  return `${window.location.pathname}${query ? `?${query}` : ""}`;
}

function syncUrl(route, { replace = false } = {}) {
  if (urlLocked) return;
  const next = serializeRoute(route);
  const current = `${window.location.pathname}${window.location.search}`;
  if (next === current && !window.location.hash) return;
  const method = replace ? "replaceState" : "pushState";
  window.history[method]({ route: route || null }, "", next);
}

/* -------------------------------------------------------------------------- */
/* Window layer                                                               */
/* -------------------------------------------------------------------------- */

function closeOtherWindows(exceptId) {
  if (!isMobile()) return;
  manager.running().forEach((win) => {
    if (win.id !== exceptId) manager.close(win.id);
  });
}

function openApp(id, route = null, { sync = true, replace = false } = {}) {
  if (!APP_MAP.has(id)) id = "projects";
  closeOtherWindows(id);
  const nextRoute = route ? { ...route, app: id } : { app: id };
  if (sync) syncUrl(nextRoute, { replace });
  manager.open(id, { route: nextRoute, focus: true });
  closePanels();
  renderTaskbar();
}

function openDesktopIcon(item) {
  if (item.href) {
    window.open(item.href, "_blank", "noopener,noreferrer");
    return;
  }
  openApp(item.app, { app: item.app });
}

/* -------------------------------------------------------------------------- */
/* Desktop icons                                                              */
/* -------------------------------------------------------------------------- */

function renderDesktopIcons() {
  const host = $("#desktop-icons");
  if (!host) return;
  host.innerHTML = DESKTOP_ICONS.map((item, index) => {
    const tag = item.href ? "a" : "button";
    const attrs = item.href
      ? `href="${item.href}" target="_blank" rel="noopener noreferrer"`
      : `type="button" data-app="${item.app}"`;
    return `
      <${tag} class="desktop-icon" data-tint="${item.tint}" ${attrs} aria-label="${escapeHtml(item.label)}" style="--icon-order:${index}">
        <span class="desktop-icon__tile">${icon(item.icon)}</span>
        <span class="desktop-icon__label">${escapeHtml(item.label)}</span>
      </${tag}>`;
  }).join("");

  host.querySelectorAll("[data-app]").forEach((button) => {
    button.addEventListener("click", () => openDesktopIcon({ app: button.dataset.app }));
  });
}

/* -------------------------------------------------------------------------- */
/* Taskbar                                                                    */
/* -------------------------------------------------------------------------- */

function runningIds() {
  return new Set(manager.running().map((win) => win.id));
}

function taskbarAppButton(id) {
  const app = APP_MAP.get(id);
  if (!app) return "";
  const win = manager.get(id);
  const active = manager.activeId === id && !win?.minimized;
  const classes = [
    "taskbar-app",
    win ? "is-open" : "",
    active ? "is-active" : "",
    win?.minimized ? "is-minimized" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `
    <button type="button" class="${classes}" data-taskbar-app="${id}" title="${escapeHtml(APP_LABELS[id] || app.title)}" aria-label="${escapeHtml(APP_LABELS[id] || app.title)}" aria-pressed="${active}">
      <span class="taskbar-app__icon">${icon(app.icon)}</span>
      <span class="taskbar-app__dot" aria-hidden="true"></span>
    </button>`;
}

function renderTaskbar() {
  const host = $("#taskbar");
  if (!host) return;
  const ids = [...new Set([...PINNED, ...manager.running().map((win) => win.id)])];
  const wifiOn = !document.body.classList.contains("is-offline") && navigator.onLine;
  const theme = document.documentElement.dataset.theme || "dark";

  host.innerHTML = `
    <div class="taskbar__inner">
      <button type="button" class="taskbar__start" data-start aria-label="Open Start" aria-expanded="false" title="Start">
        <span class="taskbar__start-grid" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="taskbar__start-label" aria-hidden="true">Start</span>
        <span class="taskbar__start-caret" aria-hidden="true"></span>
      </button>

      <label class="taskbar__search">
        ${icon("search")}
        <input type="search" data-taskbar-search placeholder="Search" aria-label="Search the portfolio" autocomplete="off" />
        <kbd>Ctrl K</kbd>
      </label>

      <div class="taskbar__apps" role="group" aria-label="Pinned and running apps">
        ${ids.map(taskbarAppButton).join("")}
      </div>

      <div class="taskbar__tray">
        <div class="nav-actions taskbar__install" aria-label="Install app"></div>
        <button type="button" class="taskbar__tray-btn" data-theme-toggle data-tray-theme aria-label="Switch theme" title="Switch theme">
          ${icon(theme === "light" ? "moon" : "sun")}
        </button>
        <button type="button" class="taskbar__tray-group" data-quick-settings aria-label="Quick settings" title="Network, sound and battery" aria-expanded="false">
          ${icon(wifiOn ? "wifi" : "wifiOff")}
          ${icon("volume")}
          ${icon("battery")}
          ${icon("chevronUp")}
        </button>
        <button type="button" class="taskbar__clock" data-clock aria-label="Clock">
          <span class="taskbar__clock-time" data-clock-time>--:--</span>
          <span class="taskbar__clock-date" data-clock-date>---</span>
        </button>
      </div>
    </div>`;

  mountInstallButtons();

  host.querySelector("[data-start]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    togglePanel("start");
  });
  host.querySelector("[data-quick-settings]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    togglePanel("quick");
  });
  host.querySelector("[data-tray-theme]")?.addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "light" ? "dark" : "light");
  });

  host.querySelectorAll("[data-taskbar-app]").forEach((button) => {
    button.addEventListener("click", () => {
      const id = button.dataset.taskbarApp;
      const win = manager.get(id);
      if (win && manager.activeId === id && !win.minimized) {
        manager.minimize(id);
      } else {
        openApp(id, { app: id });
      }
    });
  });

  const search = host.querySelector("[data-taskbar-search]");
  if (search) {
    search.value = $("#search-panel")?.hidden === false ? $("#search-panel")?.querySelector("[data-panel-search]")?.value || "" : "";
    search.addEventListener("focus", () => openSearch(search.value));
    search.addEventListener("input", () => {
      const panelInput = $("#search-panel")?.querySelector("[data-panel-search]");
      if (panelInput) panelInput.value = search.value;
      if ($("#search-panel")?.hidden) openSearch(search.value);
      else renderSearchResults(search.value);
    });
    search.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        const first = searchItems[0];
        if (first) runSearchItem(first);
      }
      if (event.key === "Escape") closePanels();
    });
  }

  renderClock();
}

function renderClock() {
  const now = new Date();
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  const date = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(now);
  const full = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(now);
  document.querySelectorAll("[data-clock-time]").forEach((node) => {
    node.textContent = time;
  });
  document.querySelectorAll("[data-clock-date]").forEach((node) => {
    node.textContent = date;
  });
  document.querySelectorAll("[data-clock]").forEach((node) => {
    node.title = full;
    node.setAttribute("aria-label", full);
  });
}

/* -------------------------------------------------------------------------- */
/* Search                                                                     */
/* -------------------------------------------------------------------------- */

function indexData() {
  return {
    projects: currentData.projects || [],
    posts: currentData.posts || [],
    books: currentData.books || [],
  };
}

function search(query) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const index = buildSearchIndex(indexData());
  return index
    .map((item) => {
      const haystack = `${item.title} ${item.subtitle} ${item.keywords}`.toLowerCase();
      if (!terms.every((term) => haystack.includes(term))) return null;
      let score = 0;
      const title = item.title.toLowerCase();
      if (title.startsWith(terms[0])) score += 6;
      if (title.includes(terms[0])) score += 3;
      if (item.type === "app") score += 2;
      if (item.type === "project") score += 1;
      return { item, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .slice(0, 12)
    .map((entry) => entry.item);
}

function resultMarkup(item, index) {
  const typeLabel = {
    app: "App",
    project: "Project",
    post: "Essay",
    book: "Book",
    skill: "Skill",
    external: "Link",
  }[item.type] || "";
  return `
    <button type="button" class="dx-result" data-result-index="${index}">
      <span class="dx-result__icon" data-tint="${item.type}">${icon(item.icon)}</span>
      <span class="dx-result__text">
        <strong>${escapeHtml(item.title)}</strong>
        <small>${escapeHtml(item.subtitle)}</small>
      </span>
      <span class="dx-result__type">${typeLabel}</span>
      <span class="dx-result__chev">${icon("chevronDown")}</span>
    </button>`;
}

function runSearchItem(item) {
  closePanels();
  if (!item) return;
  if (item.href) {
    if (item.href.startsWith("mailto:")) window.location.href = item.href;
    else window.open(item.href, "_blank", "noopener,noreferrer");
    return;
  }
  if (item.route) {
    const { app, ...rest } = item.route;
    openApp(app, { app, ...rest });
  }
}

function renderResults(host, query, emptyMarkup) {
  if (!host) return;
  searchItems = query.trim() ? search(query) : [];
  if (!query.trim()) {
    host.innerHTML = emptyMarkup;
    host.querySelectorAll("[data-quick-result]").forEach((button) => {
      button.addEventListener("click", () => {
        const item = searchItemsQuick[Number(button.dataset.quickResult)];
        runSearchItem(item);
      });
    });
    return;
  }
  if (!searchItems.length) {
    host.innerHTML = `<div class="dx-search-empty">${icon("search")}<strong>No matches for “${escapeHtml(query)}”</strong><span>Try a project, skill, essay or book title.</span></div>`;
    return;
  }
  host.innerHTML = searchItems.map(resultMarkup).join("");
  host.querySelectorAll("[data-result-index]").forEach((button) => {
    button.addEventListener("click", () => runSearchItem(searchItems[Number(button.dataset.resultIndex)]));
  });
}

let searchItemsQuick = [];
function quickResultItems() {
  const data = indexData();
  const items = [];
  data.projects.slice(0, 3).forEach((project) => {
    items.push({
      type: "project",
      id: project.slug,
      title: project.title,
      subtitle: `${project.category} · ${project.tech.slice(0, 2).join(" · ")}`,
      icon: "vscode",
      route: { app: "code", project: project.slug },
    });
  });
  data.posts.slice(0, 3).forEach((post) => {
    items.push({
      type: "post",
      id: post.slug,
      title: post.title,
      subtitle: `${post.readTime} min read · ${post.tags.slice(0, 2).join(" · ")}`,
      icon: "blog",
      route: { app: "blog", post: post.slug },
    });
  });
  return items.slice(0, 5);
}

const quickMarkup = () => {
  searchItemsQuick = quickResultItems();
  if (!searchItemsQuick.length) {
    return `<div class="dx-search-empty">${icon("sparkles")}<strong>Start typing</strong><span>Search projects, skills, essays and books.</span></div>`;
  }
  return `
    <p class="dx-search-label">Quick results</p>
    ${searchItemsQuick
      .map(
        (item, index) => `
          <button type="button" class="dx-result" data-quick-result="${index}">
            <span class="dx-result__icon" data-tint="${item.type}">${icon(item.icon)}</span>
            <span class="dx-result__text"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span>
            <span class="dx-result__chev">${icon("chevronDown")}</span>
          </button>`,
      )
      .join("")}`;
};

function renderSearchPanel() {
  const panel = $("#search-panel");
  if (!panel) return;
  panel.innerHTML = `
    <div class="dx-search-panel__head">
      ${icon("search")}
      <input type="search" data-panel-search placeholder="Search projects, skills, essays, books" aria-label="Search" autocomplete="off" />
      <kbd>Esc</kbd>
    </div>
    <div class="dx-search-panel__body" data-search-body></div>
    <footer class="dx-search-panel__foot"><span>Search across the whole desktop</span><span><kbd>Enter</kbd> open first</span></footer>`;

  const input = panel.querySelector("[data-panel-search]");
  const body = panel.querySelector("[data-search-body]");
  renderResults(body, "", quickMarkup());

  input.addEventListener("input", () => {
    const taskbarInput = document.querySelector("[data-taskbar-search]");
    if (taskbarInput) taskbarInput.value = input.value;
    renderResults(body, input.value, quickMarkup());
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanels();
    if (event.key === "Enter" && searchItems.length) {
      event.preventDefault();
      runSearchItem(searchItems[0]);
    }
  });
  input.focus();
}

function openSearch(value = "") {
  closePanels("search");
  const panel = $("#search-panel");
  if (!panel) return;
  panel.hidden = false;
  panel.classList.add("is-open");
  renderSearchPanel();
  const input = panel.querySelector("[data-panel-search]");
  if (input) {
    input.value = value;
    if (!document.activeElement?.matches("[data-taskbar-search]")) input.focus();
    else input.setSelectionRange(value.length, value.length);
  }
  renderResults(panel.querySelector("[data-search-body]"), value, quickMarkup());
}

function renderSearchResults(query) {
  const panel = $("#search-panel");
  if (!panel || panel.hidden) return;
  const body = panel.querySelector("[data-search-body]");
  renderResults(body, query, quickMarkup());
}

/* -------------------------------------------------------------------------- */
/* Start menu                                                                 */
/* -------------------------------------------------------------------------- */

function startBodyMarkup() {
  const data = indexData();
  const pinned = START_PINNED.map((id) => {
    const app = APP_MAP.get(id);
    return `
      <button type="button" class="start-app" data-start-app="${id}" title="${escapeHtml(APP_LABELS[id])}">
        <span class="start-app__tile" data-app="${id}">${icon(app.icon)}</span>
        <span>${escapeHtml(APP_LABELS[id])}</span>
      </button>`;
  }).join("");

  const recent = [];
  data.posts.slice(0, 2).forEach((post) => {
    recent.push({
      type: "post",
      title: post.title,
      subtitle: `${post.readTime} min read · ${post.tags.slice(0, 2).join(" · ")}`,
      icon: "blog",
      route: { app: "blog", post: post.slug },
    });
  });
  data.projects.slice(0, 2).forEach((project) => {
    recent.push({
      type: "project",
      title: project.title,
      subtitle: `${project.category} · ${project.tech.slice(0, 2).join(" · ")}`,
      icon: "vscode",
      route: { app: "code", project: project.slug },
    });
  });

  return `
    <section class="start-section">
      <header class="start-section__head">
        <h2>Pinned</h2>
        <button type="button" class="start-all" data-start-all>All apps ${icon("arrowRight")}</button>
      </header>
      <div class="start-pinned">${pinned}</div>
    </section>
    <section class="start-section">
      <header class="start-section__head">
        <h2>Recommended</h2>
        <span>${data.projects.length + data.posts.length} items</span>
      </header>
      ${
        recent.length
          ? `<div class="start-recommended">${recent
              .map(
                (item) => `
                <button type="button" class="start-rec" data-start-rec="${escapeHtml(JSON.stringify(item.route))}">
                  <span class="start-rec__icon" data-app="${item.route.app}">${icon(item.icon)}</span>
                  <span class="start-rec__text"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.subtitle)}</small></span>
                  <span class="start-rec__chev">${icon("chevronDown")}</span>
                </button>`,
              )
              .join("")}</div>`
          : `<p class="start-empty">Recommendations appear here once content loads.</p>`
      }
    </section>`;
}

function bindStartBody(host) {
  host.querySelectorAll("[data-start-app]").forEach((button) => {
    button.addEventListener("click", () => openApp(button.dataset.startApp, { app: button.dataset.startApp }));
  });
  host.querySelectorAll("[data-start-rec]").forEach((button) => {
    button.addEventListener("click", () => {
      try {
        const route = JSON.parse(button.dataset.startRec);
        openApp(route.app, route);
      } catch {
        /* ignore malformed route */
      }
    });
  });
  host.querySelector("[data-start-all]")?.addEventListener("click", () => {
    const input = $("#start-menu [data-start-search]");
    if (input) {
      input.value = "*";
      input.focus();
      renderStartBody("*");
    }
  });
}

function renderStartBody(query = "") {
  const host = $("#start-menu [data-start-body]");
  if (!host) return;
  if (!query.trim()) {
    host.innerHTML = startBodyMarkup();
    bindStartBody(host);
    return;
  }
  if (query.trim() === "*") {
    host.innerHTML = `
      <p class="dx-search-label">All apps</p>
      <div class="start-all-grid">${START_PINNED.map((id) => {
        const app = APP_MAP.get(id);
        return `<button type="button" class="start-redirect" data-start-app="${id}"><span data-app="${id}">${icon(app.icon)}</span>${escapeHtml(APP_LABELS[id])}</button>`;
      }).join("")}</div>
      <p class="dx-search-label">Recent content</p>
      <div class="start-recommended">${indexData().projects
        .slice(0, 4)
        .map(
          (project) =>
            `<button type="button" class="start-rec" data-start-rec='${escapeHtml(JSON.stringify({ app: "code", project: project.slug }))}'><span class="start-rec__icon" data-app="code">${icon("vscode")}</span><span class="start-rec__text"><strong>${escapeHtml(project.title)}</strong><small>${escapeHtml(project.category)}</small></span><span class="start-rec__chev">${icon("chevronDown")}</span></button>`,
        )
        .join("")}</div>`;
    bindStartBody(host);
    return;
  }

  const results = search(query);
  searchItems = results;
  if (!results.length) {
    host.innerHTML = `<div class="dx-search-empty">${icon("search")}<strong>No matches for “${escapeHtml(query)}”</strong><span>Try a project, skill, essay or book title.</span></div>`;
    return;
  }
  host.innerHTML = results.map(resultMarkup).join("");
  host.querySelectorAll("[data-result-index]").forEach((button) => {
    button.addEventListener("click", () => runSearchItem(results[Number(button.dataset.resultIndex)]));
  });
}

function renderStartMenu() {
  const panel = $("#start-menu");
  if (!panel) return;
  panel.innerHTML = `
    <span class="start-handle" aria-hidden="true"></span>
    <div class="start-search">
      ${icon("search")}
      <input type="search" data-start-search placeholder="Search apps, files and essays" aria-label="Search the start menu" autocomplete="off" value="${escapeHtml(startQuery)}" />
    </div>
    <div class="start-body" data-start-body></div>
    <div class="start-profile">
      <button type="button" class="start-profile__id" data-profile>
        <span class="dx-avatar dx-avatar--sm">LA</span>
        <span><strong>${escapeHtml(profile.fullName)}</strong><small>${escapeHtml(profile.availability)}</small></span>
      </button>
      <button type="button" class="start-profile__contact" data-profile-contact>${icon("contact")} Contact Me</button>
    </div>`;

  const input = panel.querySelector("[data-start-search]");
  renderStartBody(startQuery);
  input.addEventListener("input", () => {
    startQuery = input.value;
    renderStartBody(startQuery);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanels();
    if (event.key === "Enter" && searchItems.length) {
      event.preventDefault();
      runSearchItem(searchItems[0]);
    }
  });
  panel.querySelector("[data-profile]")?.addEventListener("click", () => openApp("about"));
  panel.querySelector("[data-profile-contact]")?.addEventListener("click", () => openApp("contact"));
}

/* -------------------------------------------------------------------------- */
/* Quick settings                                                             */
/* -------------------------------------------------------------------------- */

const QS_KEY = "portfolio-quick-settings";
const defaultSettings = {
  wifi: true,
  bluetooth: false,
  airplane: false,
  saver: false,
  night: false,
  brightness: 100,
  volume: 70,
};
let quick = { ...defaultSettings };

try {
  const stored = JSON.parse(localStorage.getItem(QS_KEY) || "null");
  if (stored && typeof stored === "object") quick = { ...quick, ...stored };
} catch {
  /* private mode */
}

function persistQuick() {
  try {
    localStorage.setItem(QS_KEY, JSON.stringify(quick));
  } catch {
    /* private mode */
  }
}

function applyQuick() {
  document.documentElement.style.setProperty(
    "--desk-brightness",
    String(Math.max(0.45, quick.brightness / 100)),
  );
  document.body.classList.toggle("is-night-light", Boolean(quick.night));
  document.body.classList.toggle("is-battery-saver", Boolean(quick.saver));
}

function quickTile(key, title, subtitle, iconName, on) {
  return `
    <button type="button" class="qs-tile ${on ? "is-on" : ""}" data-qs-toggle="${key}" aria-pressed="${on}">
      <span class="qs-tile__icon">${icon(iconName)}</span>
      <span class="qs-tile__text"><strong>${title}</strong><small>${subtitle}</small></span>
    </button>`;
}

function renderQuickSettings() {
  const panel = $("#quick-settings");
  if (!panel) return;
  const theme = document.documentElement.dataset.theme || "dark";
  panel.innerHTML = `
    <div class="qs-head"><h2>Quick settings</h2><span>${escapeHtml(profile.location)}</span></div>
    <div class="qs-grid">
      ${quickTile("wifi", "Wi-Fi", quick.airplane ? "Off · airplane mode" : quick.wifi ? "luncity-home" : "Off", "wifi", quick.wifi && !quick.airplane)}
      ${quickTile("bluetooth", "Bluetooth", quick.bluetooth ? "On" : "Off", "bluetooth", quick.bluetooth)}
      ${quickTile("airplane", "Airplane mode", quick.airplane ? "On" : "Off", "wifiOff", quick.airplane)}
      ${quickTile("saver", "Battery saver", quick.saver ? "On" : "Off", "battery", quick.saver)}
      ${quickTile("night", "Night light", quick.night ? "On" : "Off", "moon", quick.night)}
      <button type="button" class="qs-tile qs-tile--static" data-theme-choice="${theme === "light" ? "dark" : "light"}">
        <span class="qs-tile__icon">${icon(theme === "light" ? "moon" : "sun")}</span>
        <span class="qs-tile__text"><strong>Theme</strong><small>${theme === "light" ? "Switch to dark" : "Switch to light"}</small></span>
      </button>
    </div>

    <div class="qs-slider">
      <span class="qs-slider__icon">${icon("sun")}</span>
      <input type="range" min="50" max="100" value="${quick.brightness}" data-qs-range="brightness" aria-label="Brightness" />
      <span class="qs-slider__value" data-range-value="brightness">${quick.brightness}%</span>
    </div>
    <div class="qs-slider">
      <span class="qs-slider__icon">${icon(quick.volume ? "volume" : "volumeOff")}</span>
      <input type="range" min="0" max="100" value="${quick.volume}" data-qs-range="volume" aria-label="Volume" />
      <span class="qs-slider__value" data-range-value="volume">${quick.volume}%</span>
    </div>

    <div class="qs-foot">
      <span class="qs-network">${icon(navigator.onLine ? "wifi" : "wifiOff")} ${navigator.onLine ? "Connected" : "Offline"}</span>
      <button type="button" class="qs-theme" data-theme-choice="dark" aria-pressed="${theme === "dark"}">${icon("moon")} Dark</button>
      <button type="button" class="qs-theme" data-theme-choice="light" aria-pressed="${theme === "light"}">${icon("sun")} Light</button>
    </div>`;

  panel.querySelectorAll("[data-qs-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.qsToggle;
      quick[key] = !quick[key];
      if (key === "airplane" && quick.airplane) quick.wifi = false;
      if (key === "wifi" && quick.wifi) quick.airplane = false;
      persistQuick();
      applyQuick();
      renderQuickSettings();
      renderTaskbar();
    });
  });

  panel.querySelectorAll("[data-qs-range]").forEach((range) => {
    range.addEventListener("input", () => {
      const key = range.dataset.qsRange;
      quick[key] = Number(range.value);
      persistQuick();
      applyQuick();
      const output = panel.querySelector(`[data-range-value="${key}"]`);
      if (output) output.textContent = `${quick[key]}%`;
    });
  });

  panel.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      setTheme(button.dataset.themeChoice);
      renderQuickSettings();
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Panels                                                                     */
/* -------------------------------------------------------------------------- */

function panelNode(name) {
  return {
    start: $("#start-menu"),
    quick: $("#quick-settings"),
    search: $("#search-panel"),
  }[name];
}

function closePanels(except = "") {
  ["start", "quick", "search"].forEach((name) => {
    if (name === except) return;
    const node = panelNode(name);
    if (node && !node.hidden) {
      node.hidden = true;
      node.classList.remove("is-open");
    }
  });
  document.querySelector("[data-start]")?.setAttribute("aria-expanded", "false");
  document.querySelector("[data-quick-settings]")?.setAttribute("aria-expanded", "false");
}

function togglePanel(name) {
  const node = panelNode(name);
  if (!node) return;
  const willOpen = node.hidden;
  closePanels(name);
  if (!willOpen) {
    closePanels();
    return;
  }
  node.hidden = false;
  node.classList.add("is-open");
  if (name === "start") {
    startQuery = "";
    renderStartMenu();
    document.querySelector("[data-start]")?.setAttribute("aria-expanded", "true");
    // On touch screens, focusing the search field pops the virtual keyboard and
    // pushes the menu under it. Tap the field explicitly instead.
    if (!isMobile()) {
      window.setTimeout(() => node.querySelector("[data-start-search]")?.focus(), 40);
    }
  }
  if (name === "quick") {
    renderQuickSettings();
    document.querySelector("[data-quick-settings]")?.setAttribute("aria-expanded", "true");
  }
  if (name === "search") {
    openSearch("");
    document.querySelector("[data-taskbar-search]")?.focus();
  }
}

/* -------------------------------------------------------------------------- */
/* Theme, toasts and boot                                                     */
/* -------------------------------------------------------------------------- */

function setTheme(theme) {
  const safe = theme === "light" ? "light" : "dark";
  applyTheme(safe);
  renderTaskbar();
  if (!$("#quick-settings")?.hidden) renderQuickSettings();
}

function toast(message, tone = "info") {
  const stack = $("#toast-stack");
  if (!stack) return;
  const node = document.createElement("div");
  node.className = `dx-toast dx-toast--${tone}`;
  node.innerHTML = `${icon(tone === "success" ? "check" : tone === "warning" ? "warning" : "info")}<span>${escapeHtml(message)}</span>`;
  stack.append(node);
  window.requestAnimationFrame(() => node.classList.add("is-visible"));
  window.setTimeout(() => {
    node.classList.remove("is-visible");
    window.setTimeout(() => node.remove(), 240);
  }, 3400);
}

function boot() {
  applyTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark", {
    persist: false,
  });
  renderDesktopIcons();
  applyQuick();

  manager = new WindowManager({
    layer: $("#window-layer"),
    apps: APP_MAP,
    isMobile,
    onChange: () => {
      const maximized = manager
        .running()
        .some((win) => win.maximized && !win.minimized);
      document.documentElement.classList.toggle("has-maximized-window", maximized);
      renderTaskbar();
      if (!$("#start-menu")?.hidden) renderStartMenu();
      if (!manager.running().length) {
        syncUrl({ app: null }, { replace: true });
      } else if (manager.activeRoute() && !urlLocked) {
        syncUrl(manager.activeRoute(), { replace: true });
      }
    },
    onRoute: (route) => syncUrl(route),
  });

  renderTaskbar();
  renderQuickSettings();
  renderStartMenu();
  renderClock();
  window.setInterval(renderClock, 1000);

  // First paint comes from the bundled content so the desktop is immediately
  // usable; live Firestore data replaces it as soon as it arrives.
  currentData = sampleDesktopData();
  manager.setData(currentData);
  document.documentElement.classList.add("desktop-loaded");

  const initial = routeFromLocation();
  const initialRoute = initial || { app: "projects" };
  openApp(initialRoute.app, initialRoute, { replace: true });
  document.documentElement.classList.add("desktop-ready");
  if (window.location.hash) {
    window.history.replaceState({ route: initialRoute }, "", serializeRoute(initialRoute));
  }

  loadDesktopData()
    .then((data) => {
      currentData = data;
      manager.setData(data);
      renderTaskbar();
      if (!$("#start-menu")?.hidden) renderStartMenu();
      if (!$("#search-panel")?.hidden) renderSearchResults(
        document.querySelector("[data-panel-search]")?.value || "",
      );
      if (!$("#quick-settings")?.hidden) renderQuickSettings();
    })
    .catch((error) => {
      console.error("[desktop] Failed to load data:", error);
      currentData = { projects: [], posts: [], books: [], timeline: [], errors: {} };
      manager.setData(currentData);
      toast("Some content could not be loaded. Check your connection.", "warning");
    });

  window.addEventListener("popstate", () => {
    urlLocked = true;
    closePanels();
    const route = routeFromLocation() || { app: "projects" };
    closeOtherWindows(route.app);
    manager.open(route.app, { route, focus: true });
    urlLocked = false;
    renderTaskbar();
  });

  window.addEventListener("online", () => {
    renderTaskbar();
    if (!$("#quick-settings")?.hidden) renderQuickSettings();
    toast("Back online.", "success");
  });
  window.addEventListener("offline", () => {
    renderTaskbar();
    if (!$("#quick-settings")?.hidden) renderQuickSettings();
    toast("You are offline. Cached content still works.", "warning");
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.target.closest("#taskbar, #start-menu, #quick-settings, #search-panel")) return;
    closePanels();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePanels();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch("");
      document.querySelector("[data-taskbar-search]")?.focus();
    }
  });

  document.addEventListener("desktop:theme", (event) => {
    setTheme(event.detail?.theme || (document.documentElement.dataset.theme === "light" ? "dark" : "light"));
  });
  document.addEventListener("desktop:toast", (event) => {
    toast(event.detail?.message || "", event.detail?.tone || "info");
  });

  // The PWA banner stack should sit above the desktop but below windows' focus.
  const installSlot = document.querySelector(".taskbar__install");
  if (installSlot) installSlot.setAttribute("aria-hidden", "false");

  window.desktop = { manager, open: openApp, theme: setTheme };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot, { once: true });
} else {
  boot();
}
