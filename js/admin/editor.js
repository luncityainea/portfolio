/** Markdown blog editor with live preview and local draft backup. */
import {
  createPost,
  deletePost,
  getAllPosts,
  isSlugTaken,
  updatePost,
} from "../api.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  initAdminShell,
  setButtonBusy,
  showToast,
} from "./ui.js";
import { initCoverUpload } from "./media.js";
import { enhanceContent, renderMarkdown } from "../markdown.js";
import {
  debounce,
  escapeHtml,
  parseTags,
  readingTime,
  slugify,
} from "../utils.js";

const BACKUP_PREFIX = "portfolio:admin:draft:";

const session = await requireAdmin();
if (session.redirecting || session.unauthorized) {
  // Navigation already handled.
} else {
  initAdminShell(session);
}

const titleInput = document.getElementById("post-title");
const slugInput = document.getElementById("post-slug");
const summaryInput = document.getElementById("post-summary");
const tagsInput = document.getElementById("post-tags");
const contentInput = document.getElementById("post-content");
const preview = document.getElementById("editor-preview");
const cover = initCoverUpload(document.getElementById("editor-cover"), {
  folder: "posts",
  disabled: Boolean(session.demo),
});
const statusBadge = document.getElementById("editor-status");
const publishButton = document.getElementById("editor-publish");
const draftButton = document.getElementById("editor-save-draft");
const deleteButton = document.getElementById("editor-delete");
const viewLink = document.getElementById("editor-view");
const heading = document.getElementById("editor-heading");
const metrics = document.getElementById("editor-metrics");
const backupState = document.getElementById("editor-backup-state");
const backupSlot = document.getElementById("editor-backup");
const formError = document.getElementById("editor-error");
const publishedDate = document.getElementById("editor-published-date");

let postId = new URLSearchParams(window.location.search).get("id") || "";
let wasPublished = false;
let slugTouched = Boolean(postId);
let renderToken = 0;
let saving = false;

const backupKey = () => `${BACKUP_PREFIX}${postId || "new"}`;

async function boot() {
  bindInputs();
  bindToolbar();
  bindActions();
  renderPreview();
  updateMetrics();
  updateStatus();

  if (session.demo) {
    if (postId) {
      showError(
        "This post cannot be loaded in demo mode. Connect Firebase to edit real posts.",
      );
    }
    return;
  }
  if (session.error) {
    showError("Firebase could not be reached. Reload the page to try again.");
    return;
  }

  if (postId) {
    try {
      const posts = await getAllPosts();
      const post = posts.find((item) => item.id === postId);
      if (!post) {
        showError("That post no longer exists. It may have been deleted.");
        publishButton && (publishButton.disabled = true);
        draftButton && (draftButton.disabled = true);
        return;
      }
      fillForm(post);
    } catch (error) {
      console.error("[editor] Load failed:", error);
      showError(error?.message || "Could not load this post.");
      return;
    }
  } else {
    checkBackup();
  }

  if (postId) checkBackup();
}

function fillForm(post) {
  wasPublished = Boolean(post.published);
  slugTouched = true;
  titleInput.value = post.title || "";
  slugInput.value = post.slug || "";
  summaryInput.value = post.summary || "";
  tagsInput.value = (post.tags || []).join(", ");
  contentInput.value = post.content || "";
  cover.setUrl(post.coverImage || "");
  document.title = `${post.title || "Edit"} — luncity Ainea Admin`;
  updateStatus();
  if (publishedDate) {
    publishedDate.textContent = post.publishedAt
      ? `Published ${new Date(
          post.publishedAt?.toDate?.() ?? post.publishedAt,
        ).toLocaleDateString("en", { dateStyle: "medium" })}`
      : "Never published";
  }
  renderPreview();
  updateMetrics();
}

function updateStatus() {
  if (statusBadge) {
    statusBadge.textContent = wasPublished ? "Published" : "Draft";
    statusBadge.className = `status-badge ${
      wasPublished ? "status-badge--published" : "status-badge--draft"
    }`;
  }
  if (publishButton) publishButton.textContent = wasPublished ? "Update" : "Publish";
  if (viewLink) {
    viewLink.hidden = !wasPublished;
    viewLink.href = `/blog-post.html?slug=${encodeURIComponent(
      slugify(slugInput?.value || titleInput?.value || ""),
    )}`;
  }
  if (deleteButton) deleteButton.hidden = !postId;
  if (heading) heading.textContent = postId ? "Edit essay" : "New essay";
  document.title = `${postId ? "Edit essay" : "New essay"} — luncity Ainea Admin`;
}

function bindInputs() {
  titleInput?.addEventListener("input", () => {
    if (!slugTouched && slugInput) slugInput.value = slugify(titleInput.value);
    scheduleBackup();
    updateMetrics();
  });
  slugInput?.addEventListener("input", () => {
    slugTouched = true;
    scheduleBackup();
  });
  summaryInput?.addEventListener("input", scheduleBackup);
  tagsInput?.addEventListener("input", scheduleBackup);
  contentInput?.addEventListener("input", () => {
    renderPreview();
    updateMetrics();
    scheduleBackup();
  });
}

function bindToolbar() {
  document.querySelectorAll("[data-md]").forEach((button) => {
    button.addEventListener("click", () => {
      applyMarkdown(button.dataset.md);
    });
  });
}

function bindActions() {
  draftButton?.addEventListener("click", () => save(false));
  publishButton?.addEventListener("click", () => save(true));
  deleteButton?.addEventListener("click", removePost);

  document.addEventListener("keydown", (event) => {
    const meta = event.metaKey || event.ctrlKey;
    if (!meta) return;
    if (event.key.toLowerCase() === "s") {
      event.preventDefault();
      save(false);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      save(true);
    }
  });

  window.addEventListener("beforeunload", (event) => {
    if (!isDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });
}

/* -------------------------------------------------------------------------- */
/* Markdown toolbar                                                           */
/* -------------------------------------------------------------------------- */

function replaceSelection(text, selectionStart, selectionEnd) {
  if (!contentInput) return;
  contentInput.setRangeText(text, selectionStart, selectionEnd, "end");
  contentInput.focus();
  contentInput.dispatchEvent(new Event("input", { bubbles: true }));
}

function wrap(before, after, placeholder) {
  if (!contentInput) return;
  const { selectionStart: start, selectionEnd: end, value } = contentInput;
  const selected = value.slice(start, end) || placeholder;
  replaceSelection(`${before}${selected}${after}`, start, end);
  if (!value.slice(start, end)) {
    contentInput.setSelectionRange(start + before.length, start + before.length + placeholder.length);
  }
}

function prefixLines(prefixes) {
  if (!contentInput) return;
  const { selectionStart: start, selectionEnd: end, value } = contentInput;
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = value.indexOf("\n", end);
  const sliceEnd = lineEnd === -1 ? value.length : lineEnd;
  const block = value.slice(lineStart, sliceEnd);
  const lines = block.split("\n");
  const prefixed = lines
    .map((line, index) =>
      `${Array.isArray(prefixes) ? prefixes[index] || prefixes[prefixes.length - 1] : prefixes}${line}`,
    )
    .join("\n");
  replaceSelection(prefixed, lineStart, sliceEnd);
}

function applyMarkdown(action) {
  if (!contentInput) return;
  switch (action) {
    case "bold":
      wrap("**", "**", "bold text");
      break;
    case "italic":
      wrap("*", "*", "italic text");
      break;
    case "code":
      wrap("`", "`", "code");
      break;
    case "h2":
      prefixLines("## ");
      break;
    case "h3":
      prefixLines("### ");
      break;
    case "quote":
      prefixLines("> ");
      break;
    case "ul":
      prefixLines("- ");
      break;
    case "ol": {
      const count = Math.max(1, (contentInput.value.slice(contentInput.selectionStart, contentInput.selectionEnd).match(/\n/g) || []).length + 1);
      prefixLines(Array.from({ length: count }, (_, index) => `${index + 1}. `));
      break;
    }
    case "link": {
      const { selectionStart: start, selectionEnd: end, value } = contentInput;
      const selected = value.slice(start, end) || "link text";
      replaceSelection(`[${selected}](https://)`, start, end);
      break;
    }
    case "codeblock":
      wrap("\n```js\n", "\n```\n", "// code");
      break;
    case "hr":
      wrap("\n\n---\n\n", "", "");
      break;
    default:
      break;
  }
}

/* -------------------------------------------------------------------------- */
/* Preview & metrics                                                          */
/* -------------------------------------------------------------------------- */

const renderPreview = debounce(async () => {
  if (!preview) return;
  const token = ++renderToken;
  const markdown = contentInput?.value || "";
  if (!markdown.trim()) {
    preview.innerHTML =
      '<div class="editor-preview__empty">Your preview appears here.<br>Start writing in the left pane.</div>';
    return;
  }
  try {
    const html = await renderMarkdown(markdown);
    if (token !== renderToken) return;
    preview.innerHTML = html;
    await enhanceContent(preview);
  } catch (error) {
    if (token !== renderToken) return;
    console.warn("[editor] Preview failed:", error);
    preview.textContent = markdown;
  }
}, 180);

function updateMetrics() {
  if (!metrics) return;
  const content = contentInput?.value || "";
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  metrics.textContent = `${words} ${words === 1 ? "word" : "words"} · ${readingTime(
    content,
  )} min read`;
}

function showError(message = "") {
  if (!formError) return;
  formError.textContent = message;
  formError.hidden = !message;
}

function currentPayload() {
  const title = titleInput?.value.trim() || "";
  const content = contentInput?.value || "";
  const summary =
    summaryInput?.value.trim() ||
    content
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/[#>*_`[\]()]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 158);

  return {
    title,
    slug: slugify(slugInput?.value || title),
    summary,
    content,
    tags: parseTags(tagsInput?.value || ""),
    coverImage: cover.getUrl(),
  };
}

async function save(publish) {
  if (saving) return;
  if (session.demo || session.error) {
    showToast("Connect Firebase before saving posts.", "error");
    return;
  }

  showError();
  const data = currentPayload();

  if (!data.title) {
    showError("Give the essay a title before saving.");
    titleInput?.focus();
    return;
  }
  if (!data.content.trim()) {
    showError("The essay body is empty.");
    contentInput?.focus();
    return;
  }
  if (!data.slug) {
    showError("Add a slug using letters, numbers and dashes.");
    return;
  }

  if (!publish && wasPublished) {
    const confirmed = await confirmDialog({
      title: "Unpublish this essay?",
      message:
        "It will be removed from the public blog and saved as a draft. You can publish it again at any time.",
      confirmLabel: "Save as draft",
    });
    if (!confirmed) return;
  }

  saving = true;
  setButtonBusy(publish ? publishButton : draftButton, true, publish ? "Publishing…" : "Saving…");
  if (draftButton) draftButton.disabled = true;
  if (publishButton) publishButton.disabled = true;

  try {
    if (await isSlugTaken("posts", data.slug, postId || "")) {
      showError(`The slug “${data.slug}” is already used by another post.`);
      return;
    }

    const payload = { ...data, published: Boolean(publish) };
    if (postId) {
      await updatePost(postId, payload, { wasPublished });
    } else {
      postId = await createPost(payload);
      history.replaceState({}, "", `/admin/editor.html?id=${encodeURIComponent(postId)}`);
    }

    wasPublished = Boolean(publish);
    clearBackup();
    updateStatus();
    if (summaryInput && !summaryInput.value.trim()) summaryInput.value = data.summary;
    if (publishedDate) {
      publishedDate.textContent = wasPublished ? "Published just now" : "Never published";
    }
    showToast(
      wasPublished
        ? postId
          ? "Essay published."
          : "Essay created and published."
        : "Draft saved.",
    );
  } catch (error) {
    console.error("[editor] Save failed:", error);
    showError(error?.message || "Could not save the essay.");
    showToast(error?.message || "Could not save the essay.", "error");
  } finally {
    saving = false;
    setButtonBusy(publish ? publishButton : draftButton, false);
    if (draftButton) draftButton.disabled = false;
    if (publishButton) publishButton.disabled = false;
  }
}

async function removePost() {
  if (!postId) return;
  const confirmed = await confirmDialog({
    title: "Delete this essay?",
    message:
      "The post and its Markdown content will be permanently deleted. This cannot be undone.",
    confirmLabel: "Delete essay",
    danger: true,
  });
  if (!confirmed) return;

  try {
    await deletePost(postId);
    clearBackup();
    showToast("Essay deleted.");
    window.setTimeout(() => window.location.replace("/admin/posts.html"), 700);
  } catch (error) {
    console.error("[editor] Delete failed:", error);
    showToast(error?.message || "Could not delete the essay.", "error");
  }
}

/* -------------------------------------------------------------------------- */
/* Local draft backup                                                        */
/* -------------------------------------------------------------------------- */

const scheduleBackup = debounce(writeBackup, 500);

function snapshot() {
  return {
    title: titleInput?.value || "",
    slug: slugInput?.value || "",
    summary: summaryInput?.value || "",
    tags: tagsInput?.value || "",
    content: contentInput?.value || "",
    coverImage: cover.getUrl(),
    savedAt: Date.now(),
  };
}

function writeBackup() {
  try {
    const data = snapshot();
    if (!data.title.trim() && !data.content.trim()) {
      localStorage.removeItem(backupKey());
      return;
    }
    localStorage.setItem(backupKey(), JSON.stringify(data));
    if (backupState) {
      backupState.textContent = `Local backup ${new Date(
        data.savedAt,
      ).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })}`;
    }
  } catch {
    /* localStorage may be unavailable */
  }
}

function readBackup() {
  try {
    const raw = localStorage.getItem(backupKey());
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  }
}

function clearBackup() {
  try {
    localStorage.removeItem(backupKey());
    localStorage.removeItem(`${BACKUP_PREFIX}new`);
  } catch {
    /* ignore */
  }
  if (backupSlot) backupSlot.innerHTML = "";
  if (backupState) backupState.textContent = "";
}

function checkBackup() {
  if (!backupSlot) return;
  const data = readBackup();
  if (!data) return;

  const same =
    data.title === (titleInput?.value || "") &&
    data.content === (contentInput?.value || "") &&
    data.summary === (summaryInput?.value || "");
  if (same) {
    clearBackup();
    return;
  }

  const when = data.savedAt
    ? new Date(data.savedAt).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })
    : "earlier";

  backupSlot.innerHTML = `
    <div class="local-backup" role="status">
      <strong>Unsaved local draft</strong>
      <span>Found a backup from ${escapeHtml(when)}.</span>
      <button type="button" class="btn btn--ghost btn--sm" data-backup-restore>Restore</button>
      <button type="button" class="btn btn--ghost btn--sm" data-backup-discard>Discard</button>
    </div>`;

  backupSlot.querySelector("[data-backup-restore]")?.addEventListener("click", () => {
    if (titleInput) titleInput.value = data.title || "";
    if (slugInput) slugInput.value = data.slug || slugify(data.title || "");
    if (summaryInput) summaryInput.value = data.summary || "";
    if (tagsInput) tagsInput.value = data.tags || "";
    if (contentInput) contentInput.value = data.content || "";
    cover.setUrl(data.coverImage || "");
    backupSlot.innerHTML = "";
    renderPreview();
    updateMetrics();
    showToast("Local draft restored.");
  });

  backupSlot.querySelector("[data-backup-discard]")?.addEventListener("click", () => {
    clearBackup();
    showToast("Local backup discarded.", "info");
  });
}

function isDirty() {
  if (saving) return false;
  const data = snapshot();
  if (!data.title.trim() && !data.content.trim()) return false;
  return Boolean(readBackup());
}

if (!session.redirecting && !session.unauthorized) {
  await boot();
}
