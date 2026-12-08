/** Admin project management. */
import {
  createProject,
  deleteProject,
  getAllProjects,
  isSlugTaken,
  updateProject,
} from "../api.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  emptyRow,
  formatAdminDate,
  initAdminShell,
  setButtonBusy,
  showToast,
} from "./ui.js";
import { initCoverUpload, guardThumbnails } from "./media.js";
import { escapeHtml, parseTags, slugify } from "../utils.js";

const ICONS = {
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  trash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>',
};

const session = await requireAdmin();
if (session.redirecting || session.unauthorized) {
  // Navigation already handled.
} else {
  initAdminShell(session);
}

const tbody = document.getElementById("project-body");
const countNode = document.getElementById("project-count");
const search = document.getElementById("project-search");
const dialog = document.getElementById("project-dialog");
const form = document.getElementById("project-form");
const formError = form?.querySelector("[data-form-error]");
const dialogTitle = dialog?.querySelector("[data-dialog-title]");
const saveButton = form?.querySelector('button[type="submit"]');
const titleInput = form?.elements.namedItem("title");
const slugInput = form?.elements.namedItem("slug");
const cover = initCoverUpload(form?.querySelector("[data-cover]"), {
  folder: "projects",
  disabled: Boolean(session.demo),
});

let items = [];
let editingId = null;
let slugTouched = false;

if (!session.redirecting && !session.unauthorized) {
  if (!session.demo && !session.error) await boot();
  else renderDisabled();
}

function renderDisabled() {
  if (!tbody) return;
  tbody.innerHTML = emptyRow(
    7,
    session.demo
      ? "Connect Firebase to manage projects."
      : "Could not connect to Firebase.",
  );
  if (countNode) countNode.textContent = "0 projects";
}

async function boot() {
  if (!tbody || !form) return;
  tbody.innerHTML = `<tr><td colspan="7"><div class="admin-loading">Loading projects</div></td></tr>`;

  try {
    items = await getAllProjects();
  } catch (error) {
    console.error("[projects] Load failed:", error);
    showToast(error?.message || "Could not load projects.", "error");
    renderDisabled();
    return;
  }

  document.querySelectorAll("[data-count-projects]").forEach((node) => {
    node.textContent = String(items.length);
  });

  render();
  bindEvents();
  openFromQuery();
}

function render() {
  if (!tbody) return;
  document.querySelectorAll("[data-count-projects]").forEach((node) => {
    node.textContent = String(items.length);
  });
  const query = (search?.value || "").trim().toLowerCase();
  const visible = items.filter((project) => {
    const haystack =
      `${project.title} ${project.slug} ${project.category} ${project.tech.join(" ")}`.toLowerCase();
    return haystack.includes(query);
  });

  if (countNode) {
    countNode.textContent = `${visible.length} of ${items.length} ${
      items.length === 1 ? "project" : "projects"
    }`;
  }

  tbody.innerHTML = visible.length
    ? visible.map(projectRow).join("")
    : emptyRow(7, query ? "No projects match your search." : "No projects yet.");
  guardThumbnails(tbody);
}

function projectRow(project) {
  const coverImage = project.coverImage || "/assets/projects/placeholder.svg";
  return `<tr>
    <td><img class="thumb" data-thumb data-fallback-src="/assets/projects/placeholder.svg" src="${escapeHtml(
      coverImage,
    )}" alt="" loading="lazy"></td>
    <td class="wrap-cell">
      <span class="cell-title">${escapeHtml(project.title)}</span>
      <span class="cell-sub">/${escapeHtml(project.slug)} · ${
        project.tech.length ? escapeHtml(project.tech.slice(0, 3).join(" · ")) : "no stack"
      }</span>
    </td>
    <td>${escapeHtml(project.category)}</td>
    <td>${
      project.featured
        ? '<span class="status-badge status-badge--published">Featured</span>'
        : '<span class="status-badge">Standard</span>'
    }</td>
    <td class="num">${Number.isFinite(project.order) ? project.order : "—"}</td>
    <td class="num">${escapeHtml(formatAdminDate(project.updatedAt || project.createdAt))}</td>
    <td>
      <div class="cell-actions">
        <button type="button" class="admin-icon-btn" data-edit="${escapeHtml(
          project.id,
        )}" aria-label="Edit ${escapeHtml(project.title)}" title="Edit">${ICONS.edit}</button>
        <button type="button" class="admin-icon-btn admin-icon-btn--danger" data-delete="${escapeHtml(
          project.id,
        )}" aria-label="Delete ${escapeHtml(project.title)}" title="Delete">${ICONS.trash}</button>
      </div>
    </td>
  </tr>`;
}

function bindEvents() {
  document.getElementById("new-project")?.addEventListener("click", openNew);

  search?.addEventListener("input", render);

  tbody?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      const project = items.find((item) => item.id === edit.dataset.edit);
      if (project) openEdit(project);
      return;
    }
    const remove = event.target.closest("[data-delete]");
    if (remove) {
      const project = items.find((item) => item.id === remove.dataset.delete);
      if (project) removeProject(project);
    }
  });

  titleInput?.addEventListener("input", () => {
    if (slugTouched || editingId) return;
    if (slugInput) slugInput.value = slugify(titleInput.value);
  });

  slugInput?.addEventListener("input", () => {
    slugTouched = true;
  });

  form?.addEventListener("submit", saveProject);
}

function showFormError(message = "") {
  if (!formError) return;
  formError.textContent = message;
  formError.hidden = !message;
}

function openNew() {
  if (!dialog || !form) return;
  editingId = null;
  slugTouched = false;
  form.reset();
  cover.clear();
  showFormError();
  const nextOrder = items.length
    ? Math.max(...items.map((project) => project.order || 0)) + 1
    : 1;
  const orderField = form.elements.namedItem("order");
  if (orderField) orderField.value = String(nextOrder);
  if (dialogTitle) dialogTitle.textContent = "New project";
  if (saveButton) saveButton.textContent = "Create project";
  dialog.showModal();
  titleInput?.focus();
}

function openEdit(project) {
  if (!dialog || !form) return;
  editingId = project.id;
  slugTouched = true;
  form.reset();
  showFormError();

  const set = (name, value) => {
    const field = form.elements.namedItem(name);
    if (!field) return;
    if (field.type === "checkbox") field.checked = Boolean(value);
    else field.value = value ?? "";
  };

  set("title", project.title);
  set("slug", project.slug);
  set("category", project.category);
  set("summary", project.summary);
  set("description", project.description);
  set("tech", project.tech.join(", "));
  set("liveUrl", project.liveUrl);
  set("repoUrl", project.repoUrl);
  set("order", project.order);
  set("featured", project.featured);
  cover.setUrl(project.coverImage);

  if (dialogTitle) dialogTitle.textContent = "Edit project";
  if (saveButton) saveButton.textContent = "Save changes";
  dialog.showModal();
  titleInput?.focus();
}

function validUrl(value) {
  if (!value) return true;
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

async function saveProject(event) {
  event.preventDefault();
  if (!form || !saveButton) return;
  showFormError();

  const field = (name) => form.elements.namedItem(name);
  const title = field("title")?.value.trim() || "";
  const summary = field("summary")?.value.trim() || "";
  const liveUrl = field("liveUrl")?.value.trim() || "";
  const repoUrl = field("repoUrl")?.value.trim() || "";

  if (!title) {
    showFormError("A title is required.");
    field("title")?.focus();
    return;
  }
  if (!summary) {
    showFormError("Add a one-line summary for the project cards.");
    field("summary")?.focus();
    return;
  }
  if (!validUrl(liveUrl) || !validUrl(repoUrl)) {
    showFormError("Links must start with http:// or https://.");
    return;
  }

  const slug = slugify(field("slug")?.value || title) || slugify(title);
  if (!slug) {
    showFormError("Add a slug using letters, numbers and dashes.");
    return;
  }

  const orderValue = Number(field("order")?.value);
  const payload = {
    title,
    slug,
    summary,
    description: field("description")?.value.trim() || "",
    category: field("category")?.value.trim() || "Web",
    tech: parseTags(field("tech")?.value || ""),
    liveUrl,
    repoUrl,
    coverImage: cover.getUrl(),
    featured: Boolean(field("featured")?.checked),
    order: Number.isFinite(orderValue) ? orderValue : 100,
  };

  setButtonBusy(saveButton, true, "Saving…");
  try {
    if (await isSlugTaken("projects", slug, editingId || "")) {
      showFormError(`The slug “${slug}” is already used by another project.`);
      setButtonBusy(saveButton, false);
      return;
    }

    if (editingId) {
      await updateProject(editingId, payload);
      showToast("Project updated.");
    } else {
      await createProject(payload);
      showToast("Project created.");
    }

    dialog?.close();
    items = await getAllProjects();
    render();
  } catch (error) {
    console.error("[projects] Save failed:", error);
    showFormError(error?.message || "Could not save the project.");
    setButtonBusy(saveButton, false);
    return;
  }
  setButtonBusy(saveButton, false);
}

async function removeProject(project) {
  const confirmed = await confirmDialog({
    title: "Delete project?",
    message: `“${project.title}” will be removed from the public site. This cannot be undone.`,
    confirmLabel: "Delete project",
    danger: true,
  });
  if (!confirmed) return;

  try {
    await deleteProject(project.id);
    items = items.filter((item) => item.id !== project.id);
    render();
    showToast("Project deleted.");
  } catch (error) {
    console.error("[projects] Delete failed:", error);
    showToast(error?.message || "Could not delete the project.", "error");
  }
}

function openFromQuery() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("new") === "1") {
    openNew();
  } else {
    const editId = params.get("edit");
    if (editId) {
      const project = items.find((item) => item.id === editId);
      if (project) openEdit(project);
    }
  }
  if (params.has("new") || params.has("edit")) {
    history.replaceState({}, "", "/admin/projects.html");
  }
}
