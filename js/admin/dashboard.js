/** Admin overview dashboard. */
import {
  getAllBooks,
  getAllPosts,
  getAllProjects,
  getBooks,
  getProjects,
  getPublishedPosts,
  seedSampleContent,
} from "../api.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  initAdminShell,
  setButtonBusy,
  showToast,
  truncate,
} from "./ui.js";
import { copyText, escapeHtml, relativeTime } from "../utils.js";

const session = await requireAdmin();
if (session.redirecting || session.unauthorized) {
  // requireAdmin has already navigated.
} else {
  initAdminShell(session);
  if (!session.demo && !session.error) await boot(session);
  else if (session.demo) await bootDemo();
}

function setText(selector, value) {
  document.querySelectorAll(selector).forEach((node) => {
    node.textContent = value;
  });
}

function renderStats({ projects, posts, books }) {
  setText("[data-stat-projects]", String(projects.length));
  setText("[data-stat-published]", String(posts.filter((p) => p.published).length));
  setText("[data-stat-drafts]", String(posts.filter((p) => !p.published).length));
  setText("[data-stat-books]", String(books.length));
  setText("[data-count-projects]", String(projects.length));
  setText("[data-count-posts]", String(posts.length));
  setText("[data-count-books]", String(books.length));
}

function writingLink(post, demo) {
  if (demo) {
    return post.published
      ? `/blog-post.html?slug=${encodeURIComponent(post.slug)}`
      : "";
  }
  return `/admin/editor.html?id=${encodeURIComponent(post.id)}`;
}

function projectLink(project, demo) {
  return demo
    ? "/index.html#work"
    : `/admin/projects.html?edit=${encodeURIComponent(project.id)}`;
}

function renderWriting(posts, demo) {
  const container = document.getElementById("recent-writing");
  if (!container) return;
  const recent = [...posts]
    .sort((a, b) => {
      const at = new Date(a.updatedAt?.toDate?.() ?? a.updatedAt ?? a.publishedAt ?? 0);
      const bt = new Date(b.updatedAt?.toDate?.() ?? b.updatedAt ?? b.publishedAt ?? 0);
      return bt - at;
    })
    .slice(0, 5);

  if (!recent.length) {
    container.innerHTML = `<div class="admin-empty"><strong>Nothing written yet</strong>Start with a short essay and publish when it is ready.</div>`;
    return;
  }

  container.innerHTML = `
    <ul class="admin-list">
      ${recent
        .map((post) => {
          const href = writingLink(post, demo);
          const title = escapeHtml(truncate(post.title, 64));
          const meta = `${post.published ? "Published" : "Draft"} · ${escapeHtml(
            relativeTime(post.updatedAt || post.publishedAt || post.createdAt),
          )}`;
          const main = href
            ? `<a href="${href}">${title}</a>`
            : `<strong>${title}</strong>`;
          return `<li>
            <div class="admin-list__main">${main}<div class="admin-list__meta">${meta}</div></div>
            <span class="status-badge ${post.published ? "status-badge--published" : "status-badge--draft"}">${
              post.published ? "Live" : "Draft"
            }</span>
          </li>`;
        })
        .join("")}
    </ul>`;
}

function renderProjects(projects, demo) {
  const container = document.getElementById("recent-projects");
  if (!container) return;
  const recent = projects.slice(0, 5);

  if (!recent.length) {
    container.innerHTML = `<div class="admin-empty"><strong>No projects yet</strong>Add the work you want people to see first.</div>`;
    return;
  }

  container.innerHTML = `
    <ul class="admin-list">
      ${recent
        .map(
          (project) => `
          <li>
            <div class="admin-list__main">
              <a href="${projectLink(project, demo)}">${escapeHtml(truncate(project.title, 52))}</a>
              <div class="admin-list__meta">${escapeHtml(project.category)} · ${
                project.tech.length
                  ? escapeHtml(project.tech.slice(0, 3).join(" · "))
                  : "no stack listed"
              }</div>
            </div>
            ${
              project.featured
                ? '<span class="status-badge status-badge--published">Featured</span>'
                : '<span class="status-badge">Standard</span>'
            }
          </li>`,
        )
        .join("")}
    </ul>`;
}

async function boot(liveSession) {
  try {
    const [projects, posts, books] = await Promise.all([
      getAllProjects(),
      getAllPosts(),
      getAllBooks(),
    ]);
    renderStats({ projects, posts, books });
    renderWriting(posts, false);
    renderProjects(projects, false);
    bindSeed();
    bindUidCopy(liveSession.user);
  } catch (error) {
    console.error("[dashboard] Failed to load:", error);
    showToast(error?.message || "Could not load dashboard data.", "error");
    setText("[data-stat-projects]", "—");
    setText("[data-stat-published]", "—");
    setText("[data-stat-drafts]", "—");
    setText("[data-stat-books]", "—");
  }
}

async function bootDemo() {
  try {
    const [projectResult, postResult, bookResult] = await Promise.all([
      getProjects(),
      getPublishedPosts(),
      getBooks(),
    ]);
    renderStats({
      projects: projectResult.items,
      posts: postResult.items,
      books: bookResult.items,
    });
    renderWriting(postResult.items, true);
    renderProjects(projectResult.items, true);
  } catch (error) {
    console.error("[dashboard] Demo load failed:", error);
  }

  document.querySelectorAll("[data-demo-note]").forEach((node) => {
    node.hidden = false;
  });
}

function bindSeed() {
  const button = document.getElementById("seed-content");
  if (!button) return;
  button.addEventListener("click", async () => {
    const confirmed = await confirmDialog({
      title: "Import sample content?",
      message:
        "This writes the sample projects, posts and books into Firestore using fixed IDs. Existing documents with those IDs will be overwritten.",
      confirmLabel: "Import content",
    });
    if (!confirmed) return;

    setButtonBusy(button, true, "Importing…");
    try {
      const result = await seedSampleContent();
      showToast(
        `Imported ${result.projects} projects, ${result.posts} posts and ${result.books} books.`,
      );
      window.setTimeout(() => window.location.reload(), 900);
    } catch (error) {
      console.error("[dashboard] Seed failed:", error);
      showToast(error?.message || "Could not import sample content.", "error");
      setButtonBusy(button, false);
    }
  });
}

function bindUidCopy(user) {
  const button = document.querySelector("[data-copy-uid]");
  if (!button || !user) return;
  button.addEventListener("click", async () => {
    await copyText(user.uid);
    showToast("Account UID copied to the clipboard.");
  });
}

export {};
