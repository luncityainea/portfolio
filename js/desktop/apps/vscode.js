/** VS Code — an explorer + reader for every project and essay. */
import { mountMarkdown } from "../../markdown.js";
import { findPost, findProject, profile } from "../data.js";
import { formatDate } from "../../utils.js";
import {
  escapeHtml,
  emptyState,
  icon,
  notify,
  safeUrl,
  tagList,
} from "./shared.js";

const WELCOME = `
  <div class="dx-vsc-welcome">
    <div class="dx-vsc-welcome__mark">&lt;/&gt;</div>
    <h1>Portfolio source</h1>
    <p>Every project and essay on this site, rendered as files. Pick something from the explorer.</p>
    <div class="dx-vsc-shortcuts">
      <button type="button" data-route-app="projects"><kbd>Projects</kbd><span>Browse selected work</span></button>
      <button type="button" data-route-app="blog"><kbd>Writing</kbd><span>Read the essays</span></button>
      <button type="button" data-route-app="terminal"><kbd>Terminal</kbd><span>Use the command line</span></button>
    </div>
    <p class="dx-muted">Tip: press <kbd>Ctrl</kbd> + <kbd>P</kbd> in the search field to filter files.</p>
  </div>`;

const projectMarkdown = (project) => {
  const repo = safeUrl(project.repoUrl);
  const live = safeUrl(project.liveUrl);
  return `# ${project.title}

> ${project.category}${project.tech.length ? ` · ${project.tech.slice(0, 4).join(" · ")}` : ""}

${project.summary}

## Overview

${project.description || project.summary}

## Stack

${project.tech.map((tech) => `- ${tech}`).join("\n") || "- Not listed"}

## Links

${repo ? `- [Repository](${repo})` : "- Repository not listed"}
${live ? `- [Live app](${live})` : ""}
`;
};

const postMarkdown = (post) => {
  return `# ${post.title}

*${formatDate(post.publishedAt)} · ${post.readTime} min read · ${post.author}*

${post.summary}

${post.content || "_Draft in progress._"}
`;
};

const aboutMarkdown = () => `# ${profile.name}

**${profile.role}** · ${profile.location}

${profile.bio.map((paragraph) => `${paragraph}\n`).join("\n")}

## Focus

${profile.facts.map(([label, value]) => `- **${label}**: ${value}`).join("\n")}

## Elsewhere

- [GitHub](${profile.github})
- [LinkedIn](${profile.linkedin})
- [Email](mailto:${profile.email})
`;

const resumeMarkdown = () => `# Résumé

The full PDF is available for download from this machine.

- [Download ${profile.resumeName}](${profile.resume})
- [Email me](mailto:${profile.email})

## Highlights

${profile.facts.map(([label, value]) => `- **${label}**: ${value}`).join("\n")}
`;

function treeMarkup(data, state) {
  const query = state.filter.toLowerCase();
  const match = (text) => !query || text.toLowerCase().includes(query);

  const projects = (data.projects || []).filter((project) =>
    match(`${project.title} ${project.slug} ${project.tech.join(" ")}`),
  );
  const posts = (data.posts || []).filter((post) =>
    match(`${post.title} ${post.slug} ${post.tags.join(" ")}`),
  );

  return `
    <div class="dx-vsc-tree">
      <div class="dx-vsc-tree__root">
        <span class="dx-vsc-caret">${icon("chevronDown")}</span>
        <span class="dx-vsc-tree__label">PORTFOLIO</span>
      </div>
      <button type="button" class="dx-vsc-file is-root" data-file="about">
        <span class="dx-vsc-tree__icon">${icon("markdown")}</span>about.md
      </button>
      <button type="button" class="dx-vsc-file is-root" data-file="resume">
        <span class="dx-vsc-tree__icon">${icon("resume")}</span>resume.md
      </button>

      <button type="button" class="dx-vsc-folder" data-folder="projects">
        <span class="dx-vsc-caret ${state.expanded.projects ? "is-open" : ""}">${icon("chevronDown")}</span>
        <span class="dx-vsc-tree__label">PROJECTS</span>
        <span class="dx-vsc-count">${projects.length}</span>
      </button>
      ${
        state.expanded.projects
          ? projects.length
            ? projects
                .map(
                  (project) => `
                    <button type="button" class="dx-vsc-file ${state.activeProject === project.slug ? "is-active" : ""}" data-project-file="${escapeHtml(project.slug)}">
                      <span class="dx-vsc-tree__icon is-rust">${icon("code")}</span>${escapeHtml(project.title)}
                    </button>`,
                )
                .join("")
            : `<p class="dx-vsc-none">No matching projects</p>`
          : ""
      }

      <button type="button" class="dx-vsc-folder" data-folder="posts">
        <span class="dx-vsc-caret ${state.expanded.posts ? "is-open" : ""}">${icon("chevronDown")}</span>
        <span class="dx-vsc-tree__label">ESSAYS</span>
        <span class="dx-vsc-count">${posts.length}</span>
      </button>
      ${
        state.expanded.posts
          ? posts.length
            ? posts
                .map(
                  (post) => `
                    <button type="button" class="dx-vsc-file ${state.activePost === post.slug ? "is-active" : ""}" data-post-file="${escapeHtml(post.slug)}">
                      <span class="dx-vsc-tree__icon">${icon("markdown")}</span>${escapeHtml(post.title)}
                    </button>`,
                )
                .join("")
            : `<p class="dx-vsc-none">No matching essays</p>`
          : ""
      }
    </div>`;
}

function tabsMarkup(state) {
  if (!state.tabs.length) return "";
  return state.tabs
    .map(
      (tab) => `
        <button type="button" class="dx-vsc-tab ${tab.key === state.activeKey ? "is-active" : ""}" data-tab="${tab.key}" title="${escapeHtml(tab.title)}">
          <span class="dx-vsc-tab__icon">${icon(tab.icon)}</span>
          <span class="dx-vsc-tab__label">${escapeHtml(tab.title)}</span>
          <span class="dx-vsc-tab__close" data-tab-close="${tab.key}" role="button" aria-label="Close ${escapeHtml(tab.title)}">${icon("close")}</span>
        </button>`,
    )
    .join("");
}

function activeTab(state) {
  return state.tabs.find((tab) => tab.key === state.activeKey) || null;
}

function docForTab(tab, api) {
  const data = api.data || {};
  if (!tab) return null;
  if (tab.kind === "about") return { markdown: aboutMarkdown(), lang: "Markdown" };
  if (tab.kind === "resume") return { markdown: resumeMarkdown(), lang: "Markdown" };
  if (tab.kind === "project") {
    const project = findProject(data, tab.slug);
    if (!project) return null;
    return { markdown: projectMarkdown(project), lang: "Markdown" };
  }
  if (tab.kind === "post") {
    const post = findPost(data, tab.slug);
    if (!post) return null;
    return { markdown: postMarkdown(post), lang: "Markdown" };
  }
  return null;
}

function renderEditor(api, token) {
  const state = api.state;
  const tab = activeTab(state);
  const editor = api.content.querySelector("[data-editor]");
  if (!editor) return;

  if (!tab) {
    editor.innerHTML = WELCOME;
    bindEditor(api, editor);
    return;
  }

  const doc = docForTab(tab, api);
  if (!doc) {
    editor.innerHTML = emptyState(
      "File unavailable",
      "This file is no longer available. Pick another from the explorer.",
      "warning",
    );
    return;
  }

  editor.innerHTML = `
    <div class="dx-vsc-breadcrumb">
      <span>portfolio</span>${icon("chevronDown")}
      <span>${tab.kind === "project" ? "projects" : tab.kind === "post" ? "essays" : "root"}</span>${icon("chevronDown")}
      <strong>${escapeHtml(tab.title)}</strong>
      <span class="dx-vsc-breadcrumb__right">${icon("markdown")} Preview</span>
    </div>
    <div class="dx-vsc-docscroll">
      <article class="dx-vsc-doc prose" data-doc>${emptyState("Opening file…", "Rendering markdown.", "markdown")}</article>
    </div>`;

  const target = editor.querySelector("[data-doc]");
  mountMarkdown(doc.markdown, target).then(() => {
    if (token !== state.renderToken) return;
    target.querySelectorAll("img").forEach((img) => {
      img.loading = "lazy";
    });
  });

  bindEditor(api, editor);
}

function bindEditor(api, editor) {
  editor.querySelectorAll("[data-route-app]").forEach((button) => {
    button.addEventListener("click", () => {
      api.manager.open(button.dataset.routeApp, { focus: true });
    });
  });
}

function render(api) {
  const state = api.state;
  const data = api.data || {};
  const route = api.route || {};
  state.renderToken += 1;

  const filterScroll = api.content.querySelector("[data-tree-scroll]")?.scrollTop || 0;

  state.activeProject = route.project || null;
  state.activePost = route.post || null;

  // Keep the route in sync with tabs.
  const routeKey = route.project
    ? `project:${route.project}`
    : route.post
      ? `post:${route.post}`
      : route.file
        ? `file:${String(route.file).replace(/\.md$/i, "")}`
        : null;

  if (routeKey) openTab(api, routeKey);
  else if (!state.activeKey && state.tabs.length) {
    // Keep the last tab when the route is cleared.
  }

  if (!data.projects) {
    api.content.innerHTML = `<div class="dx-loading"><span class="dx-spinner"></span> Opening workspace…</div>`;
    return;
  }

  const tab = activeTab(state);
  const previewLang = tab ? (tab.kind === "post" ? "Markdown" : "Markdown") : "Plain Text";

  api.content.innerHTML = `
    <div class="dx-vsc">
      <div class="dx-vsc-menu">
        <span class="dx-vsc-menu__logo">${icon("vscode")} Visual Studio Code</span>
        <button type="button" data-menu>File</button>
        <button type="button" data-menu>Edit</button>
        <button type="button" data-menu>Selection</button>
        <button type="button" data-menu>View</button>
        <button type="button" data-menu>Go</button>
        <button type="button" data-menu>Run</button>
        <button type="button" data-menu>Terminal</button>
        <button type="button" data-menu>Help</button>
        <span class="dx-vsc-menu__title">portfolio — VS Code</span>
      </div>
      <div class="dx-vsc-body">
        <nav class="dx-vsc-activity" aria-label="Activity bar">
          <button type="button" class="is-active" title="Explorer" aria-label="Explorer" data-toggle-side>${icon("file")}</button>
          <button type="button" title="Search" aria-label="Search" data-focus-filter>${icon("search")}</button>
          <button type="button" title="Source control" aria-label="Source control" data-demo>${icon("code")}</button>
          <button type="button" title="Extensions" aria-label="Extensions" data-demo>${icon("grid")}</button>
          <span class="dx-vsc-activity__spacer"></span>
          <button type="button" title="Settings" aria-label="Settings" data-demo>${icon("settings")}</button>
        </nav>
        <aside class="dx-vsc-side">
          <div class="dx-vsc-side__head">
            <span>EXPLORER</span>
            <span class="dx-vsc-side__dots">···</span>
            <button type="button" class="dx-vsc-side__close" data-close-side aria-label="Close explorer" title="Close explorer">${icon("close")}</button>
          </div>
          <label class="dx-vsc-filter">
            ${icon("search")}
            <input type="search" data-file-filter placeholder="Filter files" value="${escapeHtml(state.filter)}" aria-label="Filter files" />
          </label>
          <div class="dx-vsc-tree-scroll" data-tree-scroll>${treeMarkup(data, state)}</div>
          <div class="dx-vsc-side__sections">
            <button type="button" data-demo>${icon("chevronDown")} OUTLINE</button>
            <button type="button" data-demo>${icon("chevronDown")} TIMELINE</button>
          </div>
        </aside>
        <section class="dx-vsc-main">
          <div class="dx-vsc-tabs" role="tablist">${tabsMarkup(state)}</div>
          <div class="dx-vsc-editor" data-editor></div>
        </section>
      </div>
      <footer class="dx-vsc-status">
        <span>${icon("code")} main*</span>
        <span>${icon("refresh")} 0</span>
        <span>${icon("warning")} 0 ${icon("info")} 0</span>
        <span class="dx-vsc-status__spacer"></span>
        <span>Ln 1, Col 1</span>
        <span>UTF-8</span>
        <span>${previewLang}</span>
        <span>${icon("check")} Prettier</span>
        <span>${icon("shield")} Portfolio</span>
      </footer>
    </div>`;

  renderEditor(api, state.renderToken);

  const treeScroll = api.content.querySelector("[data-tree-scroll]");
  if (treeScroll) treeScroll.scrollTop = filterScroll;

  // Sidebar files.
  api.content.querySelectorAll("[data-project-file]").forEach((button) => {
    button.addEventListener("click", () => {
      api.setRoute({ app: "code", project: button.dataset.projectFile });
      render(api);
    });
  });
  api.content.querySelectorAll("[data-post-file]").forEach((button) => {
    button.addEventListener("click", () => {
      api.setRoute({ app: "code", post: button.dataset.postFile });
      render(api);
    });
  });
  api.content.querySelectorAll("[data-file]").forEach((button) => {
    button.addEventListener("click", () => {
      const file = button.dataset.file;
      api.setRoute({ app: "code", file });
      render(api);
    });
  });
  api.content.querySelectorAll("[data-folder]").forEach((button) => {
    button.addEventListener("click", () => {
      state.expanded[button.dataset.folder] = !state.expanded[button.dataset.folder];
      render(api);
    });
  });

  // Tabs.
  api.content.querySelectorAll("[data-tab]").forEach((tabButton) => {
    tabButton.addEventListener("click", (event) => {
      if (event.target.closest("[data-tab-close]")) return;
      state.activeKey = tabButton.dataset.tab;
      syncRouteToTab(api);
      render(api);
    });
  });
  api.content.querySelectorAll("[data-tab-close]").forEach((close) => {
    close.addEventListener("click", (event) => {
      event.stopPropagation();
      const key = close.dataset.tabClose;
      const index = state.tabs.findIndex((tab) => tab.key === key);
      state.tabs = state.tabs.filter((tab) => tab.key !== key);
      if (state.activeKey === key) {
        state.activeKey = state.tabs[Math.max(0, index - 1)]?.key || null;
      }
      syncRouteToTab(api, false);
      render(api);
    });
  });

  const side = api.content.querySelector(".dx-vsc-side");
  api.content.querySelector("[data-toggle-side]")?.addEventListener("click", () => {
    side?.classList.toggle("is-open");
  });
  api.content.querySelector("[data-close-side]")?.addEventListener("click", () => {
    side?.classList.remove("is-open");
  });

  // Sidebar filter.
  const filter = api.content.querySelector("[data-file-filter]");
  filter?.addEventListener("input", () => {
    state.filter = filter.value;
    const caret = filter.selectionStart;
    render(api);
    const next = api.content.querySelector("[data-file-filter]");
    if (next) {
      next.focus();
      next.setSelectionRange(caret, caret);
    }
  });
  api.content.querySelector("[data-focus-filter]")?.addEventListener("click", () => {
    api.content.querySelector("[data-file-filter]")?.focus();
  });

  api.content.querySelectorAll("[data-menu], [data-demo]").forEach((button) => {
    button.addEventListener("click", () =>
      notify("That part of the editor is decorative — the explorer and reader are live.", "info"),
    );
  });
}

function openTab(api, key) {
  const state = api.state;
  if (state.tabs.some((tab) => tab.key === key)) {
    state.activeKey = key;
    return;
  }
  const [kind, value] = key.split(":");
  const data = api.data || {};
  let tab = null;

  if (kind === "project") {
    const project = findProject(data, value);
    if (project) {
      tab = { key, kind: "project", slug: project.slug, title: project.title, icon: "code" };
    }
  } else if (kind === "post") {
    const post = findPost(data, value);
    if (post) {
      tab = { key, kind: "post", slug: post.slug, title: post.title, icon: "markdown" };
    }
  } else if (kind === "file") {
    if (value === "about") tab = { key, kind: "about", title: "about.md", icon: "markdown" };
    if (value === "resume") tab = { key, kind: "resume", title: "resume.md", icon: "resume" };
  }

  if (tab) {
    state.tabs = [...state.tabs, tab].slice(-8);
    state.activeKey = key;
  }
}

function syncRouteToTab(api, notifyShell = true) {
  const state = api.state;
  const tab = activeTab(state);
  const route = tab
    ? tab.kind === "project"
      ? { app: "code", project: tab.slug }
      : tab.kind === "post"
        ? { app: "code", post: tab.slug }
        : { app: "code", file: tab.kind }
    : { app: "code" };
  if (notifyShell) api.setRoute(route);
  else {
    state.route = route;
    api.setRoute(route);
  }
}

export default {
  id: "code",
  title: "Visual Studio Code",
  icon: "vscode",
  defaultSize: { width: 1080, height: 720 },
  minSize: { width: 560, height: 400 },
  mount(api) {
    api.state = {
      tabs: [],
      activeKey: null,
      filter: "",
      expanded: { projects: true, posts: false },
      activeProject: null,
      activePost: null,
      renderToken: 0,
    };
    render(api);
    api.onData = () => render(api);
    api.navigate = () => render(api);
  },
};
