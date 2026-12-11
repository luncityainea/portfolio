/** Public blog: list, filter, search, and individual post rendering. */
import { getPublishedPosts } from "./api.js";
import { mountMarkdown } from "./markdown.js";
import { escapeHtml, formatDate, readingTime } from "./utils.js";
import { site } from "./site.js";

const ICONS = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7L13 18"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.7 3H21l-7.3 8.3L22.2 21h-6.2l-4.9-6.3L5.5 21H2.2l7.8-8.9L2 3h6.3l4.4 5.8L17.7 3Zm-1.1 16h1.8L7.5 4.8H5.6L16.6 19Z"/></svg>',
  linkedin:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.05c.53-.95 1.83-1.95 3.77-1.95 4.03 0 4.78 2.5 4.78 5.76V21h-4v-5.6c0-1.34-.03-3.06-1.9-3.06-1.9 0-2.2 1.46-2.2 2.96V21h-4V9Z"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>',
};

function postHref(post) {
  return `/blog-post.html?slug=${encodeURIComponent(post.slug)}`;
}

function postCard(post) {
  const cover = post.coverImage || "/assets/posts/placeholder.svg";
  const tags = post.tags
    .slice(0, 3)
    .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
    .join("");

  return `
    <article class="post-card" data-tags="${escapeHtml(post.tags.join("||"))}">
      <a class="post-card__cover" href="${postHref(post)}" tabindex="-1" aria-hidden="true">
        <img src="${escapeHtml(cover)}" alt="" loading="lazy" decoding="async">
      </a>
      <div class="post-card__body">
        <div class="post-card__meta">
          <span>${escapeHtml(formatDate(post.publishedAt || post.createdAt))}</span>
          <span class="dot"></span>
          <span>${post.readTime} min read</span>
        </div>
        <h3 class="post-card__title"><a href="${postHref(post)}">${escapeHtml(post.title)}</a></h3>
        <p class="post-card__summary">${escapeHtml(post.summary)}</p>
        <div class="post-card__footer">
          <ul class="tag-list">${tags}</ul>
          <span class="read-more">Read ${ICONS.arrow}</span>
        </div>
      </div>
    </article>`;
}

function postRow(post) {
  const tags = post.tags
    .slice(0, 2)
    .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
    .join("");

  return `
    <a class="post-row" href="${postHref(post)}">
      <time class="post-row__date" datetime="${escapeHtml(
        new Date(post.publishedAt || post.createdAt || Date.now()).toISOString(),
      )}">${escapeHtml(formatDate(post.publishedAt || post.createdAt))}</time>
      <div>
        <h3 class="post-row__title">${escapeHtml(post.title)}</h3>
        <p class="post-row__summary">${escapeHtml(post.summary)}</p>
        <div class="post-row__meta">
          ${tags}
          <span class="post-row__read">${post.readTime} min read</span>
        </div>
      </div>
      <span class="post-row__arrow" aria-hidden="true">${ICONS.arrow}</span>
    </a>`;
}

function loadingMarkup(label = "Loading posts") {
  return `<div class="loading-row">${label}…</div>`;
}

function errorMarkup(message) {
  return `
    <div class="empty-state">
      <strong>Could not load posts</strong>
      ${escapeHtml(message || "Check the Firebase configuration and try again.")}
    </div>`;
}

/* -------------------------------------------------------------------------- */
/* Home page — latest three                                                   */
/* -------------------------------------------------------------------------- */

async function initHomePosts() {
  const container = document.getElementById("home-posts");
  if (!container) return;
  container.innerHTML = loadingMarkup();

  const { items, error } = await getPublishedPosts();
  if (error) {
    container.innerHTML = `<div class="empty-state"><strong>Writing is unavailable</strong>${escapeHtml(error.message || "Check the Firebase configuration.")}</div>`;
    return;
  }
  if (!items.length) {
    container.innerHTML =
      '<div class="empty-state"><strong>No posts yet</strong>The first essay is being written.</div>';
    return;
  }

  container.innerHTML = items.slice(0, 3).map(postRow).join("");
}

/* -------------------------------------------------------------------------- */
/* Blog index                                                                 */
/* -------------------------------------------------------------------------- */

async function initBlogIndex() {
  const grid = document.getElementById("post-grid");
  if (!grid) return;

  const filterBar = document.getElementById("blog-filters");
  const searchInput = document.getElementById("blog-search");
  const demoSlot = document.getElementById("blog-demo");
  const countNode = document.getElementById("blog-count");

  grid.innerHTML = loadingMarkup();
  const { items, demo, error } = await getPublishedPosts();

  if (demo && demoSlot) {
    demoSlot.innerHTML = `
      <div class="demo-banner" role="status">
        ${ICONS.info}
        <span><strong class="text-accent">Demo content.</strong> Connect Firebase in
        <a href="/admin/">the dashboard</a> to publish real posts.</span>
      </div>`;
  }

  if (error) {
    grid.innerHTML = errorMarkup(error.message);
    return;
  }
  if (!items.length) {
    grid.innerHTML =
      '<div class="empty-state"><strong>No published posts yet</strong>Publish your first post from the admin editor.</div>';
    if (filterBar) filterBar.hidden = true;
    return;
  }

  const tags = ["All", ...new Set(items.flatMap((post) => post.tags))];
  let activeTag = "All";
  let query = "";

  const render = () => {
    const visible = items.filter((post) => {
      const matchesTag = activeTag === "All" || post.tags.includes(activeTag);
      const haystack =
        `${post.title} ${post.summary} ${post.tags.join(" ")}`.toLowerCase();
      return matchesTag && haystack.includes(query);
    });

    grid.innerHTML = visible.length
      ? visible.map(postCard).join("")
      : '<div class="empty-state"><strong>No posts match</strong>Try another tag or search term.</div>';

    if (countNode) {
      countNode.textContent = `${visible.length} ${visible.length === 1 ? "post" : "posts"}`;
    }

    grid.querySelectorAll(".post-card__cover img").forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          if (img.dataset.fallback) return;
          img.dataset.fallback = "1";
          img.src = "/assets/posts/placeholder.svg";
        },
        { once: true },
      );
    });
  };

  if (filterBar) {
    filterBar.innerHTML = tags
      .map(
        (tag) => `
          <li><button type="button" class="chip" data-blog-tag="${escapeHtml(tag)}" aria-pressed="${tag === "All"}">
            ${escapeHtml(tag)}
          </button></li>`,
      )
      .join("");

    filterBar.addEventListener("click", (event) => {
      const button = event.target.closest("[data-blog-tag]");
      if (!button) return;
      activeTag = button.dataset.blogTag;
      filterBar.querySelectorAll("[data-blog-tag]").forEach((chip) => {
        chip.setAttribute("aria-pressed", String(chip === button));
      });
      render();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      query = searchInput.value.trim().toLowerCase();
      render();
    });
  }

  const requestedTag = new URLSearchParams(window.location.search).get("tag");
  if (requestedTag && tags.includes(requestedTag)) {
    activeTag = requestedTag;
    filterBar?.querySelectorAll("[data-blog-tag]").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.blogTag === requestedTag));
    });
  }

  render();
}

/* -------------------------------------------------------------------------- */
/* Single post                                                                */
/* -------------------------------------------------------------------------- */

function setMeta(selector, value) {
  const node = document.querySelector(selector);
  if (node && value) node.setAttribute("content", value);
}

function initReadingProgress() {
  const bar = document.getElementById("reading-progress");
  if (!bar) return;
  let ticking = false;
  const update = () => {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${progress})`;
    ticking = false;
  };
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };
  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", update, { passive: true });
}

function shareLinks(post) {
  const url = window.location.href;
  const text = encodeURIComponent(post.title);
  return `
    <li><button type="button" data-copy-link>${ICONS.link} Copy link</button></li>
    <li><a href="https://twitter.com/intent/tweet?text=${text}&url=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">${ICONS.x} Share on X</a></li>
    <li><a href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener noreferrer">${ICONS.linkedin} LinkedIn</a></li>
    <li><a href="mailto:?subject=${encodeURIComponent(post.title)}&body=${encodeURIComponent(`I thought you might like this: ${url}`)}">${ICONS.mail} Email</a></li>`;
}

async function initBlogPost() {
  const body = document.getElementById("post-body");
  if (!body) return;

  initReadingProgress();

  const slug = new URLSearchParams(window.location.search).get("slug");
  const article = document.getElementById("post-article");
  const errorBox = document.getElementById("post-error");
  const { items, error } = await getPublishedPosts();

  if (error) {
    article?.setAttribute("hidden", "");
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.innerHTML = errorMarkup(error.message);
    }
    return;
  }

  const index = items.findIndex((post) => post.slug === slug);
  if (index === -1) {
    article?.setAttribute("hidden", "");
    if (errorBox) {
      errorBox.hidden = false;
      errorBox.innerHTML = `
        <div class="empty-state">
          <strong>Post not found</strong>
          This post may have been unpublished or the link is incorrect.
          <p class="mt-2"><a class="btn btn--ghost btn--sm" href="/blog.html">Back to writing</a></p>
        </div>`;
    }
    document.title = `Post not found — ${site.name}`;
    return;
  }

  const post = items[index];
  const date = post.publishedAt || post.createdAt;
  const cover = post.coverImage || "/assets/posts/placeholder.svg";
  const readTime = post.readTime || readingTime(post.content);

  document.title = `${post.title} — ${site.name}`;
  setMeta('meta[name="description"]', post.summary);
  setMeta('meta[property="og:title"]', post.title);
  setMeta('meta[property="og:description"]', post.summary);
  setMeta('meta[property="og:url"]', window.location.href);
  setMeta('meta[property="og:image"]', new URL(cover, window.location.origin).href);
  setMeta('meta[name="twitter:title"]', post.title);
  setMeta('meta[name="twitter:description"]', post.summary);
  setMeta('meta[name="twitter:image"]', new URL(cover, window.location.origin).href);

  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = window.location.href;

  const setText = (selector, value) => {
    const node = document.querySelector(selector);
    if (node) node.textContent = value;
  };

  setText("[data-post-title]", post.title);
  setText("[data-post-summary]", post.summary);
  setText("[data-post-date]", formatDate(date));
  setText("[data-post-readtime]", `${readTime} min read`);
  setText("[data-post-author]", post.author || site.name);

  const dateNode = document.querySelector("[data-post-date]");
  if (dateNode && date) {
    const parsed = new Date(date?.toDate?.() ?? date);
    if (!Number.isNaN(parsed.getTime())) dateNode.dateTime = parsed.toISOString();
  }

  const tagsNode = document.querySelector("[data-post-tags]");
  if (tagsNode) {
    tagsNode.innerHTML = post.tags
      .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
      .join("");
  }

  const coverNode = document.querySelector("[data-post-cover]");
  if (coverNode) {
    coverNode.innerHTML = `<img src="${escapeHtml(cover)}" alt="Cover art for ${escapeHtml(post.title)}" loading="eager" decoding="async">`;
    coverNode.hidden = false;
  }

  const shareNode = document.getElementById("post-share");
  if (shareNode) {
    shareNode.innerHTML = shareLinks(post);
    shareNode.querySelector("[data-copy-link]")?.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      try {
        await navigator.clipboard.writeText(window.location.href);
        button.innerHTML = `${ICONS.check} Link copied`;
        window.setTimeout(() => {
          button.innerHTML = `${ICONS.link} Copy link`;
        }, 1800);
      } catch {
        window.prompt("Copy this link:", window.location.href);
      }
    });
  }

  await mountMarkdown(post.content, body);

  const nav = document.getElementById("post-nav");
  if (nav) {
    const newer = items[index - 1];
    const older = items[index + 1];
    const links = [];
    if (newer) {
      links.push(
        `<a href="${postHref(newer)}"><span>Newer post</span><strong>${escapeHtml(newer.title)}</strong></a>`,
      );
    }
    if (older) {
      links.push(
        `<a href="${postHref(older)}"><span>Older post</span><strong>${escapeHtml(older.title)}</strong></a>`,
      );
    }
    nav.innerHTML = links.join("");
    nav.hidden = links.length === 0;
  }

  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    datePublished: date ? new Date(date?.toDate?.() ?? date).toISOString() : undefined,
    dateModified: post.updatedAt
      ? new Date(post.updatedAt?.toDate?.() ?? post.updatedAt).toISOString()
      : undefined,
    author: { "@type": "Person", name: post.author || site.name },
    image: new URL(cover, window.location.origin).href,
    mainEntityOfPage: window.location.href,
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(schema);
  document.head.append(script);
}

/* -------------------------------------------------------------------------- */
/* Entry points                                                               */
/* -------------------------------------------------------------------------- */

export async function initBlog() {
  if (document.getElementById("home-posts")) await initHomePosts();
  if (document.getElementById("post-grid")) await initBlogIndex();
  if (document.getElementById("post-body")) await initBlogPost();
}
