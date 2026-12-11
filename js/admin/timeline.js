/** Admin editor for the homepage About timeline. */
import { getTimelineForAdmin, saveTimeline } from "../api.js";
import { sampleTimeline } from "../data/sample.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  emptyRow,
  initAdminShell,
  setButtonBusy,
  showToast,
  truncate,
} from "./ui.js";
import { escapeHtml } from "../utils.js";

const ICONS = {
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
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

const tbody = document.getElementById("timeline-body");
const countNode = document.getElementById("timeline-count");
const importBox = document.getElementById("timeline-import");
const importButton = document.getElementById("import-timeline");
const dialog = document.getElementById("timeline-dialog");
const form = document.getElementById("timeline-form");
const formError = form?.querySelector("[data-form-error]");
const dialogTitle = dialog?.querySelector("[data-dialog-title]");
const saveButton = form?.querySelector('button[type="submit"]');
const dateInput = form?.elements.namedItem("date");
const roleInput = form?.elements.namedItem("role");

let entries = [];
let editingIndex = -1;
let saving = false;

if (!session.redirecting && !session.unauthorized) {
  if (!session.demo && !session.error) await boot();
  else renderDisabled();
}

function renderDisabled() {
  if (!tbody) return;
  tbody.innerHTML = emptyRow(
    5,
    session.demo
      ? "Connect Firebase to edit the timeline."
      : "Could not connect to Firebase.",
  );
  if (countNode) countNode.textContent = "0 entries";
  if (importBox) importBox.hidden = true;
}

async function boot() {
  if (!tbody || !form) return;
  tbody.innerHTML = `<tr><td colspan="5"><div class="admin-loading">Loading timeline</div></td></tr>`;

  try {
    const result = await getTimelineForAdmin();
    entries = result.entries;
  } catch (error) {
    console.error("[timeline] Load failed:", error);
    showToast(error?.message || "Could not load the timeline.", "error");
    renderDisabled();
    return;
  }

  render();
  bindEvents();
}

function render() {
  if (!tbody) return;
  const total = entries.length;
  if (countNode) {
    countNode.textContent = `${total} ${total === 1 ? "entry" : "entries"}`;
  }
  document.querySelectorAll("[data-count-timeline]").forEach((node) => {
    node.textContent = String(total);
  });
  if (importBox) importBox.hidden = total > 0;

  tbody.innerHTML = total
    ? entries.map(entryRow).join("")
    : emptyRow(
        5,
        "No timeline entries yet. Add one, or import the entries currently on the homepage.",
      );
}

function entryRow(entry, index) {
  const meta = [entry.organisation, entry.description].filter(Boolean).join(" · ");
  return `<tr>
    <td>
      <div class="timeline-order">
        <button type="button" class="admin-icon-btn" data-move="-1" data-index="${index}" aria-label="Move entry ${index + 1} up" title="Move up" ${
          index === 0 ? "disabled" : ""
        }>${ICONS.up}</button>
        <button type="button" class="admin-icon-btn" data-move="1" data-index="${index}" aria-label="Move entry ${index + 1} down" title="Move down" ${
          index === entries.length - 1 ? "disabled" : ""
        }>${ICONS.down}</button>
      </div>
    </td>
    <td class="num">${escapeHtml(entry.date)}</td>
    <td class="wrap-cell">
      <span class="cell-title">${escapeHtml(entry.role)}</span>
      ${meta ? `<span class="cell-sub">${escapeHtml(truncate(meta, 96))}</span>` : ""}
    </td>
    <td>${escapeHtml(entry.location || "—")}</td>
    <td>
      <div class="cell-actions">
        <button type="button" class="admin-icon-btn" data-edit="${index}" aria-label="Edit entry ${index + 1}" title="Edit">${ICONS.edit}</button>
        <button type="button" class="admin-icon-btn admin-icon-btn--danger" data-delete="${index}" aria-label="Delete entry ${index + 1}" title="Delete">${ICONS.trash}</button>
      </div>
    </td>
  </tr>`;
}

function bindEvents() {
  document.getElementById("new-timeline-entry")?.addEventListener("click", openNew);
  importButton?.addEventListener("click", importTimeline);

  tbody?.addEventListener("click", (event) => {
    const move = event.target.closest("[data-move]");
    if (move) {
      moveEntry(Number(move.dataset.index), Number(move.dataset.move));
      return;
    }
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      openEdit(Number(edit.dataset.edit));
      return;
    }
    const remove = event.target.closest("[data-delete]");
    if (remove) {
      removeEntry(Number(remove.dataset.delete));
    }
  });

  form?.addEventListener("submit", saveEntry);
}

function showFormError(message = "") {
  if (!formError) return;
  formError.textContent = message;
  formError.hidden = !message;
}

function openNew() {
  if (!dialog || !form) return;
  editingIndex = -1;
  form.reset();
  showFormError();
  if (dialogTitle) dialogTitle.textContent = "New entry";
  if (saveButton) saveButton.textContent = "Add entry";
  dialog.showModal();
  dateInput?.focus();
}

function openEdit(index) {
  if (!dialog || !form) return;
  const entry = entries[index];
  if (!entry) return;

  editingIndex = index;
  form.reset();
  showFormError();

  const set = (name, value) => {
    const field = form.elements.namedItem(name);
    if (field) field.value = value ?? "";
  };
  set("date", entry.date);
  set("role", entry.role);
  set("organisation", entry.organisation);
  set("location", entry.location);
  set("description", entry.description);

  if (dialogTitle) dialogTitle.textContent = "Edit entry";
  if (saveButton) saveButton.textContent = "Save changes";
  dialog.showModal();
  dateInput?.focus();
}

async function saveEntry(event) {
  event.preventDefault();
  if (!form || !saveButton) return;
  showFormError();

  const field = (name) => form.elements.namedItem(name);
  const date = field("date")?.value.trim() || "";
  const role = field("role")?.value.trim() || "";

  if (!date) {
    showFormError("Add the dates for this entry.");
    field("date")?.focus();
    return;
  }
  if (!role) {
    showFormError("Add the role or qualification.");
    field("role")?.focus();
    return;
  }

  const entry = {
    date,
    role,
    organisation: field("organisation")?.value.trim() || "",
    location: field("location")?.value.trim() || "",
    description: field("description")?.value.trim() || "",
  };

  const isEdit = editingIndex >= 0;
  // New entries go to the top; the arrows can move them anywhere.
  const next = isEdit
    ? entries.map((item, index) => (index === editingIndex ? entry : item))
    : [entry, ...entries];

  setButtonBusy(saveButton, true, "Saving…");
  try {
    entries = await saveTimeline(next);
    dialog?.close();
    render();
    showToast(isEdit ? "Entry updated." : "Entry added.");
  } catch (error) {
    console.error("[timeline] Save failed:", error);
    showFormError(error?.message || "Could not save the entry.");
    setButtonBusy(saveButton, false);
    return;
  }
  setButtonBusy(saveButton, false);
}

async function moveEntry(index, delta) {
  if (saving) return;
  const target = index + delta;
  if (target < 0 || target >= entries.length) return;

  const next = [...entries];
  [next[index], next[target]] = [next[target], next[index]];

  saving = true;
  try {
    entries = await saveTimeline(next);
    render();
  } catch (error) {
    console.error("[timeline] Reorder failed:", error);
    showToast(error?.message || "Could not reorder the timeline.", "error");
  } finally {
    saving = false;
  }
}

async function removeEntry(index) {
  const entry = entries[index];
  if (!entry) return;

  const confirmed = await confirmDialog({
    title: "Delete entry?",
    message: `“${entry.role}” will be removed from the homepage. This cannot be undone.`,
    confirmLabel: "Delete entry",
    danger: true,
  });
  if (!confirmed) return;

  saving = true;
  try {
    entries = await saveTimeline(entries.filter((_, i) => i !== index));
    render();
    showToast("Entry deleted.");
  } catch (error) {
    console.error("[timeline] Delete failed:", error);
    showToast(error?.message || "Could not delete the entry.", "error");
  } finally {
    saving = false;
  }
}

async function importTimeline() {
  const confirmed = await confirmDialog({
    title: "Import the current timeline?",
    message:
      "This copies the four entries currently on the homepage into Firestore so you can edit them. You can change or delete them afterwards.",
    confirmLabel: "Import entries",
  });
  if (!confirmed) return;

  setButtonBusy(importButton, true, "Importing…");
  try {
    entries = await saveTimeline(sampleTimeline);
    render();
    showToast("Timeline imported. Edit the entries below.");
  } catch (error) {
    console.error("[timeline] Import failed:", error);
    showToast(error?.message || "Could not import the timeline.", "error");
  } finally {
    setButtonBusy(importButton, false);
  }
}
