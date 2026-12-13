/** Writing — a Fluent reader for the blog. */
import { mountMarkdown } from "../../markdown.js";
import { findPost, profile } from "../data.js";
import { formatDate } from "../../utils.js";
import {
  escapeHtml,
  desktopUrl,
  emptyState,
  hydrateImages,
  icon,
  notify,
  tagList,
} from "./shared.js";

function cleanBody(post) {
  return String(post.content || "").replace(/^\s*#\s+.*\r?\n+/, "");
}

function uniqueTags(posts) {
  return [...new Set(posts.flatMap((post) => post.tags))].sort((a, b) =>
    a.localeCompare(b),
  );
}

function cardMarkup(post) {
  const cover = post.coverImage || "/assets/posts/placeholder.svg";
  return `
    <article class="dx-post-card" data-post="${escapeHtml(post.slug)}" tabindex="0" role="link" aria-label="Read ${escapeHtml(post.title)}">
      <div class="dx-post-card__cover">
        <img src="${escapeHtml(cover)}" alt="" loading="lazy" data-fallback="/assets/posts/placeholder.svg" />
      </div>
      <div class="dx-post-card__body">
        <div class="dx-post-card__meta">
          <span>${formatDate(post.publishedAt)}</span><span class="dx-dot"></span><span>${post.readTime} min read</span>
        </div>
        <h2>${escapeHtml(post.title)}</h2>
        <p>${escapeHtml(post.summary)}</p>
        <div class="dx-tag-row">${tagList(post.tags)}</div>
      </div>
      <span class="dx-post-card__arrow">${icon("arrowRight")}</span>
    </article>`;
}

function renderList(api, posts, state) {
  const query = state.query.toLowerCase();
  const tag = state.tag;
  const filtered = posts.filter((post) => {
    const haystack = `${post.title} ${post.summary} ${post.tags.join(" ")}`.toLowerCase();
    return (!query || haystack.includes(query)) && (!tag || post.tags.includes(tag));
  });

  api.content.innerHTML = `
    <div class="dx-scroll dx-blog">
      <header class="dx-blog-hero">
        <div>
          <p class="dx-eyebrow">From the workbench</p>
          <h1>Writing</h1>
          <p class="dx-blog-hero__lead">Essays about systems, interfaces and the small decisions that decide whether software survives contact with reality.</p>
        </div>
        <div class="dx-blog-hero__stat">
          <strong>${posts.length}</strong>
          <span>published essays</span>
        </div>
      </header>

      <div class="dx-blog-tools">
        <label class="dx-search">
          ${icon("search")}
          <input type="search" data-post-search placeholder="Search essays, tags or topics" value="${escapeHtml(state.query)}" aria-label="Search essays" />
        </label>
        <div class="dx-chip-row" role="group" aria-label="Filter by tag">
          <button type="button" class="dx-chip ${!tag ? "is-active" : ""}" data-tag="">All</button>
          ${uniqueTags(posts)
            .map(
              (item) =>
                `<button type="button" class="dx-chip ${item === tag ? "is-active" : ""}" data-tag="${escapeHtml(item)}">${escapeHtml(item)}</button>`,
            )
            .join("")}
        </div>
      </div>

      <div class="dx-blog-list">
        ${
          filtered.length
            ? filtered.map(cardMarkup).join("")
            : emptyState(
                "No matching essays",
                query || tag
                  ? "Try a different word or clear the tag filter."
                  : "Essays will appear here once they are published.",
                "search",
              )
        }
      </div>
    </div>`;

  hydrateImages(api.content);

  const bySlug = new Map(posts.map((post) => [post.slug, post]));
  api.content.querySelectorAll("[data-post]").forEach((card) => {
    const open = () => {
      const post = bySlug.get(card.dataset.post);
      if (!post) return;
      api.setRoute({ app: "blog", post: post.slug });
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

  const search = api.content.querySelector("[data-post-search]");
  search?.addEventListener("input", () => {
    state.query = search.value.trim();
    const caret = search.selectionStart;
    render(api);
    const next = api.content.querySelector("[data-post-search]");
    if (next) {
      next.focus();
      next.setSelectionRange(caret, caret);
    }
  });

  api.content.querySelectorAll("[data-tag]").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.tag = chip.dataset.tag;
      api.setRoute({ app: "blog", tag: state.tag });
      render(api);
    });
  });
}

async function renderReader(api, post, posts) {
  const index = posts.findIndex((item) => item.slug === post.slug);
  const newer = posts[index - 1];
  const older = posts[index + 1];
  const cover = post.coverImage || "/assets/posts/placeholder.svg";
  const shareUrl = desktopUrl({ app: "blog", post: post.slug });

  api.content.innerHTML = `
    <div class="dx-scroll dx-blog-reader">
      <div class="dx-reader-bar">
        <button type="button" class="dx-btn dx-btn--subtle" data-back>${icon("back")} All essays</button>
        <div class="dx-reader-bar__actions">
          <button type="button" class="dx-icon-btn" data-copy-link title="Copy link" aria-label="Copy link">${icon("link")}</button>
          <button type="button" class="dx-btn dx-btn--ghost" data-open-code>${icon("vscode")} Open in VS Code</button>
        </div>
      </div>

      <article class="dx-article">
        <header class="dx-article__header">
          <p class="dx-eyebrow">${formatDate(post.publishedAt)} · ${post.readTime} min read</p>
          <h1>${escapeHtml(post.title)}</h1>
          <p class="dx-article__summary">${escapeHtml(post.summary)}</p>
          <div class="dx-tag-row">${tagList(post.tags, "dx-chip")}</div>
        </header>

        <figure class="dx-article__cover">
          <img src="${escapeHtml(cover)}" alt="Cover art for ${escapeHtml(post.title)}" data-fallback="/assets/posts/placeholder.svg" />
        </figure>

        <div class="dx-article__body prose" data-article-body>
          ${emptyState("Loading essay…", "Rendering markdown.", "markdown")}
        </div>

        <footer class="dx-article__footer">
          <div class="dx-author-card">
            <div class="dx-avatar" aria-hidden="true">LA</div>
            <div>
              <strong>${escapeHtml(profile.name)}</strong>
              <p>${escapeHtml(profile.role)} · ${escapeHtml(profile.location)}</p>
            </div>
            <button type="button" class="dx-btn dx-btn--ghost" data-open-contact>${icon("contact")} Contact</button>
          </div>

          <nav class="dx-article__nav" aria-label="Article navigation">
            ${
              newer
                ? `<button type="button" data-post-nav="${escapeHtml(newer.slug)}"><span>Newer essay</span><strong>${escapeHtml(newer.title)}</strong>${icon("arrowRight")}</button>`
                : "<span></span>"
            }
            ${
              older
                ? `<button type="button" data-post-nav="${escapeHtml(older.slug)}"><span>Older essay</span><strong>${escapeHtml(older.title)}</strong>${icon("arrowRight")}</button>`
                : "<span></span>"
            }
          </nav>
        </footer>
      </article>
    </div>`;

  const token = ++api.state.renderToken;
  const target = api.content.querySelector("[data-article-body]");
  mountMarkdown(cleanBody(post), target).then(() => {
    if (token !== api.state.renderToken) return;
    target.querySelectorAll("img").forEach((img) => (img.loading = "lazy"));
    target.querySelectorAll("a[href^='http']").forEach((link) => {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    });
  });

  api.content.querySelector("[data-back]")?.addEventListener("click", () => {
    api.setRoute({ app: "blog", tag: api.state.tag || undefined });
    render(api);
  });

  api.content.querySelector("[data-copy-link]")?.addEventListener("click", async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(shareUrl);
      button.innerHTML = icon("check");
      notify("Essay link copied.", "success");
      window.setTimeout(() => (button.innerHTML = icon("link")), 1800);
    } catch {
      notify(shareUrl);
    }
  });

  api.content.querySelector("[data-open-code]")?.addEventListener("click", () => {
    api.manager.open("code", { route: { app: "code", post: post.slug }, focus: true });
  });
  api.content.querySelector("[data-open-contact]")?.addEventListener("click", () => {
    api.manager.open("contact", { focus: true });
  });
  api.content.querySelectorAll("[data-post-nav]").forEach((button) => {
    button.addEventListener("click", () => {
      api.setRoute({ app: "blog", post: button.dataset.postNav });
      render(api);
    });
  });

  api.content.querySelector(".dx-blog-reader").scrollTop = 0;
}

function render(api) {
  const data = api.data || {};
  const state = api.state;
  const route = api.route || {};
  state.tag = route.tag || "";

  if (!data.posts) {
    api.content.innerHTML = `<div class="dx-loading"><span class="dx-spinner"></span> Loading essays…</div>`;
    return;
  }

  const posts = data.posts;
  if (route.post) {
    const post = findPost(data, route.post);
    if (!post) {
      api.content.innerHTML = `<div class="dx-scroll dx-blog">${emptyState(
        "Essay not found",
        "This essay may have been unpublished, or the link is wrong.",
        "warning",
      )}<div class="dx-center"><button type="button" class="dx-btn" data-back>${icon("back")} All essays</button></div></div>`;
      api.content.querySelector("[data-back]")?.addEventListener("click", () => {
        api.setRoute({ app: "blog" });
        render(api);
      });
      return;
    }
    renderReader(api, post, posts);
    return;
  }

  state.renderToken += 1;
  const scroll = api.content.querySelector(".dx-blog")?.scrollTop || 0;
  renderList(api, posts, state);
  const list = api.content.querySelector(".dx-blog");
  if (list) list.scrollTop = scroll;
}

export default {
  id: "blog",
  title: "Writing",
  icon: "blog",
  defaultSize: { width: 980, height: 700 },
  minSize: { width: 480, height: 380 },
  mount(api) {
    api.state = { query: "", tag: "", renderToken: 0 };
    render(api);
    api.onData = () => render(api);
    api.navigate = () => render(api);
  },
};
