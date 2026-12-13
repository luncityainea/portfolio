/** Projects — a Windows 11 File Explorer for selected work. */
import { projectsForGroup, findProject } from "../data.js";
import {
  escapeHtml,
  emptyState,
  hydrateImages,
  icon,
  notify,
  safeUrl,
  tagList,
} from "./shared.js";

const GROUPS = [
  { id: "all", label: "All Projects", icon: "folder" },
  { id: "web", label: "Web", icon: "code" },
  { id: "systems-ai", label: "Systems / AI", icon: "cpu" },
  { id: "open-source", label: "Open Source", icon: "star" },
];

function coverFor(project) {
  return safeUrl(project.coverImage) || "/assets/projects/placeholder.svg";
}

function countFor(data, group) {
  return projectsForGroup(data, group).length;
}

function cardMarkup(project) {
  const cover = coverFor(project);
  return `
    <article class="dx-file-card" data-project="${escapeHtml(project.slug)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(project.title)}">
      <div class="dx-file-card__cover">
        <img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async" data-fallback="/assets/projects/placeholder.svg" />
        ${project.featured ? `<span class="dx-file-card__badge">${icon("star")} Featured</span>` : ""}
      </div>
      <div class="dx-file-card__body">
        <div class="dx-file-card__top">
          <span class="dx-file-card__icon">${icon("markdown")}</span>
          <h3>${escapeHtml(project.title)}</h3>
        </div>
        <p>${escapeHtml(project.summary)}</p>
        <div class="dx-tag-row">${tagList(project.tech.slice(0, 4))}</div>
      </div>
      <footer class="dx-file-card__foot">
        <span>${escapeHtml(project.category)}</span>
        <span class="dx-file-card__open">Open ${icon("arrowRight")}</span>
      </footer>
    </article>`;
}

function detailMarkup(project, group) {
  const cover = coverFor(project);
  const live = safeUrl(project.liveUrl);
  const repo = safeUrl(project.repoUrl);
  const description = String(project.description || project.summary || "")
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");

  return `
    <div class="dx-project-detail">
      <div class="dx-project-detail__bar">
        <button type="button" class="dx-btn dx-btn--subtle" data-back>${icon("back")} All projects</button>
        <div class="dx-project-detail__crumbs">
          <span>Projects</span>${icon("chevronDown")}<span>${escapeHtml(project.category)}</span>${icon("chevronDown")}<strong>${escapeHtml(project.title)}</strong>
        </div>
      </div>

      <div class="dx-project-hero">
        <img class="dx-project-hero__image" src="${escapeHtml(cover)}" alt="" data-fallback="/assets/projects/placeholder.svg" />
        <div class="dx-project-hero__shade"></div>
        <div class="dx-project-hero__text">
          <span class="dx-pill">${escapeHtml(project.category)}</span>
          <h1>${escapeHtml(project.title)}</h1>
          <p>${escapeHtml(project.summary)}</p>
          <div class="dx-project-hero__actions">
            ${
              live
                ? `<a class="dx-btn dx-btn--primary" href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer">${icon("external")} Live app</a>`
                : ""
            }
            ${
              repo
                ? `<a class="dx-btn" href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer">${icon("github")} Source</a>`
                : ""
            }
            <button type="button" class="dx-btn dx-btn--ghost" data-open-code>${icon("vscode")} Open in VS Code</button>
          </div>
        </div>
      </div>

      <div class="dx-project-detail__grid">
        <section class="dx-panel">
          <header class="dx-panel__head">
            <span class="dx-panel__icon">${icon("info")}</span>
            <div><h2>Overview</h2><p>What it is and why it exists.</p></div>
          </header>
          <div class="dx-prose">${description}</div>
        </section>
        <aside class="dx-panel">
          <header class="dx-panel__head">
            <span class="dx-panel__icon">${icon("cpu")}</span>
            <div><h2>Stack</h2><p>Tools used in the build.</p></div>
          </header>
          <div class="dx-tag-row dx-tag-row--wrap">${tagList(project.tech, "dx-chip")}</div>
          <dl class="dx-facts dx-facts--compact">
            <div class="dx-fact"><dt>Category</dt><dd>${escapeHtml(project.category)}</dd></div>
            <div class="dx-fact"><dt>Files</dt><dd>README.md · project.json</dd></div>
            <div class="dx-fact"><dt>Status</dt><dd>${project.featured ? "Featured" : "Published"}</dd></div>
          </dl>
          <button type="button" class="dx-link-btn" data-copy-link>${icon("link")} Copy link to this project</button>
        </aside>
      </div>
    </div>`;
}

function bind(root, api, state) {
  hydrateImages(root);

  root.querySelectorAll("[data-project]").forEach((card) => {
    const open = () => {
      api.setRoute({ app: "projects", project: card.dataset.project, group: state.group });
      render(api);
    };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  });

  root.querySelectorAll("[data-group]").forEach((button) => {
    button.addEventListener("click", () => {
      state.group = button.dataset.group;
      state.query = "";
      api.setRoute({ app: "projects", group: state.group });
      render(api);
    });
  });

  root.querySelector("[data-back]")?.addEventListener("click", () => {
    api.setRoute({ app: "projects", group: state.group });
    render(api);
  });
  root.querySelector("[data-up]")?.addEventListener("click", () => {
    state.group = "all";
    api.setRoute({ app: "projects" });
    render(api);
  });

  root.querySelector("[data-open-code]")?.addEventListener("click", (event) => {
    const project = event.currentTarget.closest(".dx-project-detail");
    const slug = state.project;
    if (!slug) return;
    api.manager.open("code", { route: { app: "code", project: slug }, focus: true });
    project?.classList.add("is-leaving");
  });

  root.querySelector("[data-copy-link]")?.addEventListener("click", async () => {
    const slug = state.project;
    if (!slug) return;
    const url = `${window.location.origin}/?app=projects&project=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify("Project link copied.", "success");
    } catch {
      notify(url);
    }
  });

  const search = root.querySelector("[data-project-search]");
  search?.addEventListener("input", () => {
    state.query = search.value.trim().toLowerCase();
    const scroll = root.querySelector(".dx-exp-main")?.scrollTop || 0;
    render(api);
    const main = api.content.querySelector(".dx-exp-main");
    if (main) main.scrollTop = scroll;
    const next = api.content.querySelector("[data-project-search]");
    if (next) {
      next.focus();
      next.setSelectionRange(next.value.length, next.value.length);
    }
  });
}

function render(api) {
  const data = api.data || {};
  const route = api.route || {};
  const state = api.state;
  state.group = route.group || state.group || "all";
  state.project = route.project || null;

  const content = api.content;
  const mainScroll = content.querySelector(".dx-exp-main")?.scrollTop || 0;
  const project = state.project ? findProject(data, state.project) : null;

  if (!data.projects) {
    content.innerHTML = `<div class="dx-loading"><span class="dx-spinner"></span> Loading projects…</div>`;
    return;
  }

  if (state.project && !project) {
    content.innerHTML = `<div class="dx-explorer"><div class="dx-exp-main">${emptyState(
      "Project not found",
      "This project may have been renamed or removed.",
      "warning",
    )}<button type="button" class="dx-btn" data-back style="margin: 1rem auto">${icon("back")} All projects</button></div></div>`;
    content.querySelector("[data-back]")?.addEventListener("click", () => {
      api.setRoute({ app: "projects" });
      render(api);
    });
    return;
  }

  if (project) {
    content.innerHTML = `<div class="dx-explorer dx-explorer--detail">${detailMarkup(project, state.group)}</div>`;
    bind(content, api, state);
    content.querySelector(".dx-explorer")?.scrollTo?.(0, 0);
    return;
  }

  const items = projectsForGroup(data, state.group);
  const query = state.query || "";
  const filtered = query
    ? items.filter((item) =>
        `${item.title} ${item.summary} ${item.category} ${item.tech.join(" ")}`
          .toLowerCase()
          .includes(query),
      )
    : items;

  const groupLabel = GROUPS.find((group) => group.id === state.group)?.label || "All Projects";
  const demo = data.demo ? `<span class="dx-status-demo">demo data</span>` : "";

  content.innerHTML = `
    <div class="dx-explorer">
      <div class="dx-exp-toolbar">
        <div class="dx-exp-nav">
          <button type="button" class="dx-icon-btn" data-back aria-label="Back to all projects" title="Back">${icon("back")}</button>
          <button type="button" class="dx-icon-btn" data-up aria-label="Up to all projects" title="Up">${icon("up")}</button>
        </div>
        <nav class="dx-breadcrumb" aria-label="Breadcrumb">
          <span>${icon("folder")} Home</span>${icon("chevronDown")}
          <span>Projects</span>${icon("chevronDown")}
          <strong>${escapeHtml(groupLabel)}</strong>
        </nav>
        <label class="dx-search dx-search--compact">
          ${icon("search")}
          <input type="search" data-project-search placeholder="Search projects" value="${escapeHtml(query)}" aria-label="Search projects" />
        </label>
      </div>

      <div class="dx-exp-body">
        <aside class="dx-exp-side" aria-label="Quick access">
          <div class="dx-exp-side__title">Quick access</div>
          ${GROUPS.map(
            (group) => `
              <button type="button" class="dx-side-link ${group.id === state.group ? "is-active" : ""}" data-group="${group.id}">
                <span class="dx-side-link__icon">${icon(group.icon)}</span>
                <span>${group.label}</span>
                <span class="dx-side-link__count">${countFor(data, group.id)}</span>
              </button>`,
          ).join("")}
          <div class="dx-exp-side__title">This PC</div>
          <div class="dx-side-link dx-side-link--static">
            <span class="dx-side-link__icon">${icon("vscode")}</span><span>Portfolio source</span>
          </div>
          <div class="dx-exp-side__foot">
            <span class="dx-dot-live"></span>
            ${data.projects.length} projects indexed
          </div>
        </aside>

        <section class="dx-exp-main" aria-live="polite">
          <header class="dx-exp-head">
            <div>
              <h1>${escapeHtml(groupLabel)}</h1>
              <p>${filtered.length} of ${items.length} item${items.length === 1 ? "" : "s"} ${query ? `matching “${escapeHtml(query)}”` : "in this view"}</p>
            </div>
            <span class="dx-view-badge">${icon("grid")} Large icons</span>
          </header>
          ${
            filtered.length
              ? `<div class="dx-file-grid">${filtered.map(cardMarkup).join("")}</div>`
              : emptyState(
                  query ? "No matching projects" : "Nothing in this folder",
                  query ? `No project matches “${query}”. Try a different word.` : "Projects will appear here once they are published.",
                  "search",
                )
          }
        </section>
      </div>

      <footer class="dx-exp-status">
        <span>${filtered.length} item${filtered.length === 1 ? "" : "s"}</span>
        <span>${demo || `${icon("shield")} Live content`}</span>
      </footer>
    </div>`;

  bind(content, api, state);
  const main = content.querySelector(".dx-exp-main");
  if (main) main.scrollTop = mainScroll;
}

export default {
  id: "projects",
  title: "Projects",
  icon: "explorer",
  defaultSize: { width: 1000, height: 700 },
  minSize: { width: 520, height: 380 },
  mount(api) {
    api.state = { group: "all", project: null, query: "" };
    render(api);
    api.onData = () => render(api);
    api.navigate = () => render(api);
  },
};
