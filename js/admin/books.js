/** Admin book management, including retailer links. */
import {
  createBook,
  deleteBook,
  getAllBooks,
  isSlugTaken,
  updateBook,
} from "../api.js";
import { requireAdmin } from "./auth.js";
import {
  confirmDialog,
  emptyRow,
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
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

const session = await requireAdmin();
if (session.redirecting || session.unauthorized) {
  // Navigation already handled.
} else {
  initAdminShell(session);
}

const tbody = document.getElementById("book-body");
const countNode = document.getElementById("book-count");
const search = document.getElementById("book-search");
const dialog = document.getElementById("book-dialog");
const form = document.getElementById("book-form");
const formError = form?.querySelector("[data-form-error]");
const dialogTitle = dialog?.querySelector("[data-dialog-title]");
const saveButton = form?.querySelector('button[type="submit"]');
const titleInput = form?.elements.namedItem("title");
const slugInput = form?.elements.namedItem("slug");
const retailerRows = form?.querySelector("[data-retailer-rows]");
const retailerAdd = form?.querySelector("[data-retailer-add]");
const cover = initCoverUpload(form?.querySelector("[data-cover]"), {
  folder: "books",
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
      ? "Connect Firebase to manage books."
      : "Could not connect to Firebase.",
  );
  if (countNode) countNode.textContent = "0 books";
}

async function boot() {
  if (!tbody || !form) return;
  tbody.innerHTML = `<tr><td colspan="7"><div class="admin-loading">Loading books</div></td></tr>`;

  try {
    items = await getAllBooks();
  } catch (error) {
    console.error("[books] Load failed:", error);
    showToast(error?.message || "Could not load books.", "error");
    renderDisabled();
    return;
  }

  document.querySelectorAll("[data-count-books]").forEach((node) => {
    node.textContent = String(items.length);
  });

  render();
  bindEvents();
  openFromQuery();
}

function render() {
  if (!tbody) return;
  document.querySelectorAll("[data-count-books]").forEach((node) => {
    node.textContent = String(items.length);
  });
  const query = (search?.value || "").trim().toLowerCase();
  const visible = items.filter((book) => {
    const haystack =
      `${book.title} ${book.slug} ${book.author} ${book.tags.join(" ")}`.toLowerCase();
    return haystack.includes(query);
  });

  if (countNode) {
    countNode.textContent = `${visible.length} of ${items.length} ${
      items.length === 1 ? "book" : "books"
    }`;
  }

  tbody.innerHTML = visible.length
    ? visible.map(bookRow).join("")
    : emptyRow(7, query ? "No books match your search." : "No books yet.");
  guardThumbnails(tbody);
}

function bookRow(book) {
  const coverImage = book.coverImageUrl || "/assets/books/placeholder.svg";
  return `<tr>
    <td><img class="thumb thumb--book" data-thumb data-fallback-src="/assets/books/placeholder.svg" src="${escapeHtml(
      coverImage,
    )}" alt="" loading="lazy"></td>
    <td class="wrap-cell">
      <span class="cell-title">${escapeHtml(book.title)}</span>
      <span class="cell-sub">/${escapeHtml(book.slug)} · ${escapeHtml(book.author)}</span>
    </td>
    <td class="num">${escapeHtml(book.publishedDate || "—")}</td>
    <td class="wrap-cell">${
      book.tags.length
        ? escapeHtml(book.tags.slice(0, 3).join(" · "))
        : '<span class="num">—</span>'
    }</td>
    <td class="num">${book.retailers.length}</td>
    <td>${
      book.featured
        ? '<span class="status-badge status-badge--published">Featured</span>'
        : '<span class="status-badge">Standard</span>'
    }</td>
    <td>
      <div class="cell-actions">
        <button type="button" class="admin-icon-btn" data-edit="${escapeHtml(
          book.id,
        )}" aria-label="Edit ${escapeHtml(book.title)}" title="Edit">${ICONS.edit}</button>
        <button type="button" class="admin-icon-btn admin-icon-btn--danger" data-delete="${escapeHtml(
          book.id,
        )}" aria-label="Delete ${escapeHtml(book.title)}" title="Delete">${ICONS.trash}</button>
      </div>
    </td>
  </tr>`;
}

function bindEvents() {
  document.getElementById("new-book")?.addEventListener("click", openNew);
  search?.addEventListener("input", render);

  tbody?.addEventListener("click", (event) => {
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      const book = items.find((item) => item.id === edit.dataset.edit);
      if (book) openEdit(book);
      return;
    }
    const remove = event.target.closest("[data-delete]");
    if (remove) {
      const book = items.find((item) => item.id === remove.dataset.delete);
      if (book) removeBook(book);
    }
  });

  titleInput?.addEventListener("input", () => {
    if (slugTouched || editingId) return;
    if (slugInput) slugInput.value = slugify(titleInput.value);
  });
  slugInput?.addEventListener("input", () => {
    slugTouched = true;
  });

  retailerAdd?.addEventListener("click", () => {
    addRetailerRow();
    retailerRows?.querySelector(".retailer-row:last-child input")?.focus();
  });

  retailerRows?.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-retailer-remove]");
    if (!remove) return;
    const row = remove.closest(".retailer-row");
    if (!row) return;
    if (retailerRows.querySelectorAll(".retailer-row").length === 1) {
      row.querySelectorAll("input").forEach((input) => (input.value = ""));
      return;
    }
    row.remove();
  });

  form?.addEventListener("submit", saveBook);
}

function addRetailerRow(name = "", url = "") {
  if (!retailerRows) return;
  const row = document.createElement("div");
  row.className = "retailer-row";
  row.innerHTML = `
    <input class="input" type="text" data-retailer-name placeholder="Retailer (e.g. Amazon)" value="${escapeHtml(
      name,
    )}" aria-label="Retailer name">
    <input class="input" type="url" data-retailer-url placeholder="https://…" value="${escapeHtml(
      url,
    )}" aria-label="Retailer URL">
    <button type="button" class="admin-icon-btn admin-icon-btn--danger" data-retailer-remove aria-label="Remove retailer" title="Remove">${ICONS.close}</button>`;
  retailerRows.append(row);
}

function resetRetailers(retailers = []) {
  if (!retailerRows) return;
  retailerRows.innerHTML = "";
  const list = retailers.length ? retailers : [{ name: "", url: "" }];
  list.forEach((retailer) => addRetailerRow(retailer.name, retailer.url));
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
  resetRetailers();
  showFormError();
  const nextOrder = items.length
    ? Math.max(...items.map((book) => book.order || 0)) + 1
    : 1;
  const orderField = form.elements.namedItem("order");
  if (orderField) orderField.value = String(nextOrder);
  if (dialogTitle) dialogTitle.textContent = "New book";
  if (saveButton) saveButton.textContent = "Create book";
  dialog.showModal();
  titleInput?.focus();
}

function openEdit(book) {
  if (!dialog || !form) return;
  editingId = book.id;
  slugTouched = true;
  form.reset();
  showFormError();

  const set = (name, value) => {
    const field = form.elements.namedItem(name);
    if (!field) return;
    if (field.type === "checkbox") field.checked = Boolean(value);
    else field.value = value ?? "";
  };

  set("title", book.title);
  set("slug", book.slug);
  set("author", book.author);
  set("publishedDate", book.publishedDate);
  set("shortDescription", book.shortDescription);
  set("longDescription", book.longDescription);
  set("tags", book.tags.join(", "));
  set("order", book.order);
  set("featured", book.featured);
  cover.setUrl(book.coverImageUrl);
  resetRetailers(book.retailers);

  if (dialogTitle) dialogTitle.textContent = "Edit book";
  if (saveButton) saveButton.textContent = "Save changes";
  dialog.showModal();
  titleInput?.focus();
}

function validUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function collectRetailers() {
  if (!retailerRows) return { retailers: [], error: "" };
  const retailers = [];
  for (const row of retailerRows.querySelectorAll(".retailer-row")) {
    const name = row.querySelector("[data-retailer-name]")?.value.trim() || "";
    const url = row.querySelector("[data-retailer-url]")?.value.trim() || "";
    if (!name && !url) continue;
    if (!name || !url) {
      return {
        retailers: [],
        error: "Each retailer row needs both a name and a link.",
      };
    }
    if (!validUrl(url)) {
      return {
        retailers: [],
        error: `“${name}” has an invalid link. Use a full https:// URL.`,
      };
    }
    retailers.push({ name, url });
  }
  return { retailers, error: "" };
}

async function saveBook(event) {
  event.preventDefault();
  if (!form || !saveButton) return;
  showFormError();

  const field = (name) => form.elements.namedItem(name);
  const title = field("title")?.value.trim() || "";
  const shortDescription = field("shortDescription")?.value.trim() || "";

  if (!title) {
    showFormError("A title is required.");
    field("title")?.focus();
    return;
  }
  if (!shortDescription) {
    showFormError("Add a short description for the book cards.");
    field("shortDescription")?.focus();
    return;
  }

  const slug = slugify(field("slug")?.value || title) || slugify(title);
  if (!slug) {
    showFormError("Add a slug using letters, numbers and dashes.");
    return;
  }

  const { retailers, error } = collectRetailers();
  if (error) {
    showFormError(error);
    return;
  }

  const orderValue = Number(field("order")?.value);
  const payload = {
    title,
    slug,
    author: field("author")?.value.trim() || "luncity Ainea",
    coverImageUrl: cover.getUrl(),
    shortDescription,
    longDescription: field("longDescription")?.value.trim() || "",
    publishedDate: field("publishedDate")?.value || "",
    tags: parseTags(field("tags")?.value || ""),
    retailers,
    featured: Boolean(field("featured")?.checked),
    order: Number.isFinite(orderValue) ? orderValue : 100,
  };

  setButtonBusy(saveButton, true, "Saving…");
  try {
    if (await isSlugTaken("books", slug, editingId || "")) {
      showFormError(`The slug “${slug}” is already used by another book.`);
      setButtonBusy(saveButton, false);
      return;
    }

    if (editingId) {
      await updateBook(editingId, payload);
      showToast("Book updated.");
    } else {
      await createBook(payload);
      showToast("Book created.");
    }

    dialog?.close();
    items = await getAllBooks();
    render();
  } catch (error) {
    console.error("[books] Save failed:", error);
    showFormError(error?.message || "Could not save the book.");
    setButtonBusy(saveButton, false);
    return;
  }
  setButtonBusy(saveButton, false);
}

async function removeBook(book) {
  const confirmed = await confirmDialog({
    title: "Delete book?",
    message: `“${book.title}” and its retailer links will be removed from the public site. This cannot be undone.`,
    confirmLabel: "Delete book",
    danger: true,
  });
  if (!confirmed) return;

  try {
    await deleteBook(book.id);
    items = items.filter((item) => item.id !== book.id);
    render();
    showToast("Book deleted.");
  } catch (error) {
    console.error("[books] Delete failed:", error);
    showToast(error?.message || "Could not delete the book.", "error");
  }
}

function openFromQuery() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("new") === "1") {
    openNew();
  } else {
    const editId = params.get("edit");
    if (editId) {
      const book = items.find((item) => item.id === editId);
      if (book) openEdit(book);
    }
  }
  if (params.has("new") || params.has("edit")) {
    history.replaceState({}, "", "/admin/books.html");
  }
}
