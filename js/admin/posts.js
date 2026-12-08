/** Admin post list: status, publish toggles and deletion. */
import { deletePost, getAllPosts, updatePost } from "../api.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  emptyRow,
  formatAdminDate,
  initAdminShell,
  showToast,
  truncate,
} from "./ui.js";
import { escapeHtml } from "../utils.js";

const ICONS = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 6.2A10.9 10.9 0 0 1 12 6c6.5 0 10 6 10 6a17.6 17.6 0 0 1-3.2 3.8"/><path d="M6.1 6.1C3.5 8 2 12 2 12s3.5 6 10 6a11 11 0 0 0 4.2-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  external:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
};

const session = await requireAdmin();
if (session.redirecting || session.unauthorized) {
  // Navigation already handled.
} else {
  initAdminShell(session);
}

const tbody = document.getElementById("posts-body");
const countNode = document.getElementById("posts-count");
const search = document.getElementById("posts-search");

let items = [];

if (!session.redirecting && !session.unauthorized) {
  if (!session.demo && !session.error) await boot();
  else renderDisabled();
}

function renderDisabled() {
  if (!tbody) return;
  tbody.innerHTML = emptyRow(
    5,
    session.demo
      ? "Connect Firebase to manage posts. New drafts can still be written in the editor."
      : "Could not connect to Firebase.",
  );
  if (countNode) countNode.textContent = "0 posts";
}

async function boot() {
  if (!tbody) return;
  tbody.innerHTML = `<tr><td colspan="5"><div class="admin-loading">Loading posts</div></td></tr>`;
  try {
    items = await getAllPosts();
  } catch (error) {
    console.error("[posts] Load failed:", error);
    showToast(error?.message || "Could not load posts.", "error");
    renderDisabled();
    return;
  }

  document.querySelectorAll("[data-count-posts]").forEach((node) => {
    node.textContent = String(items.length);
  });

  render();
  bindEvents();
}

function render() {
  if (!tbody) return;
  document.querySelectorAll("[data-count-posts]").forEach((node) => {
    node.textContent = String(items.length);
  });
  const query = (search?.value || "").trim().toLowerCase();
  const visible = items.filter((post) =>
    `${post.title} ${post.slug} ${post.tags.join(" ")}`.toLowerCase().includes(query),
  );

  const published = items.filter((post) => post.published).length;
  if (countNode) {
    countNode.textContent = `${visible.length} of ${items.length} posts · ${published} published`;
  }

  tbody.innerHTML = visible.length
    ? visible.map(postRow).join("")
    : emptyRow(5, query ? "No posts match your search." : "No posts yet.");
}

function postRow(post) {
  return `<tr>
    <td class="wrap-cell">
      <span class="cell-title">${escapeHtml(truncate(post.title, 74))}</span>
      <span class="cell-sub">/${escapeHtml(post.slug)} · ${post.readTime} min read</span>
    </td>
    <td><span class="status-badge ${
      post.published ? "status-badge--published" : "status-badge--draft"
    }">${post.published ? "Published" : "Draft"}</span></td>
    <td class="wrap-cell">${
      post.tags.length
        ? escapeHtml(post.tags.slice(0, 3).join(" · "))
        : '<span class="num">—</span>'
    }</td>
    <td class="num">${escapeHtml(formatAdminDate(post.updatedAt || post.publishedAt || post.createdAt))}</td>
    <td>
      <div class="cell-actions">
        <a class="admin-icon-btn" href="/admin/editor.html?id=${encodeURIComponent(
          post.id,
        )}" aria-label="Edit ${escapeHtml(post.title)}" title="Edit">${ICONS.edit}</a>
        <button type="button" class="admin-icon-btn" data-toggle="${escapeHtml(
          post.id,
        )}" aria-label="${post.published ? "Unpublish" : "Publish"} ${escapeHtml(
          post.title,
        )}" title="${post.published ? "Unpublish" : "Publish"}">${
          post.published ? ICONS.eyeOff : ICONS.eye
        }</button>
        ${
          post.published
            ? `<a class="admin-icon-btn" href="/blog-post.html?slug=${encodeURIComponent(
                post.slug,
              )}" target="_blank" rel="noopener noreferrer" aria-label="View ${escapeHtml(
                post.title,
              )}" title="View live">${ICONS.external}</a>`
            : ""
        }
        <button type="button" class="admin-icon-btn admin-icon-btn--danger" data-delete="${escapeHtml(
          post.id,
        )}" aria-label="Delete ${escapeHtml(post.title)}" title="Delete">${ICONS.trash}</button>
      </div>
    </td>
  </tr>`;
}

function bindEvents() {
  search?.addEventListener("input", render);

  tbody?.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-toggle]");
    if (toggle) {
      const post = items.find((item) => item.id === toggle.dataset.toggle);
      if (post) togglePublished(post, toggle);
      return;
    }
    const remove = event.target.closest("[data-delete]");
    if (remove) {
      const post = items.find((item) => item.id === remove.dataset.delete);
      if (post) removePost(post);
    }
  });
}

async function togglePublished(post, button) {
  button.disabled = true;
  try {
    await updatePost(
      post.id,
      { published: !post.published },
      { wasPublished: post.published },
    );
    items = await getAllPosts();
    render();
    showToast(post.published ? "Post unpublished." : "Post published.");
  } catch (error) {
    console.error("[posts] Toggle failed:", error);
    showToast(error?.message || "Could not change the post status.", "error");
    button.disabled = false;
  }
}

async function removePost(post) {
  const confirmed = await confirmDialog({
    title: "Delete post?",
    message: `“${post.title}” will be permanently deleted, including its Markdown content.`,
    confirmLabel: "Delete post",
    danger: true,
  });
  if (!confirmed) return;

  try {
    await deletePost(post.id);
    items = items.filter((item) => item.id !== post.id);
    render();
    showToast("Post deleted.");
  } catch (error) {
    console.error("[posts] Delete failed:", error);
    showToast(error?.message || "Could not delete the post.", "error");
  }
}
