/** Public books showcase and detail dialog. */
import { getBooks } from "./api.js";
import { mountMarkdown } from "./markdown.js";
import { escapeHtml } from "./utils.js";

const ICONS = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
  external:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
  close:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

function safeUrl(value) {
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function yearOf(book) {
  if (!book.publishedDate) return "—";
  const date = new Date(book.publishedDate);
  if (!Number.isNaN(date.getTime())) return String(date.getFullYear());
  return String(book.publishedDate).slice(0, 4);
}

function retailerLinks(book, { limit = 3 } = {}) {
  const retailers = book.retailers
    .map((retailer) => ({ ...retailer, url: safeUrl(retailer.url) }))
    .filter((retailer) => retailer.url)
    .slice(0, limit);

  return retailers
    .map(
      (retailer, index) => `
        <a class="book-buy${index > 0 ? " book-buy--ghost" : ""}"
           href="${escapeHtml(retailer.url)}"
           target="_blank" rel="noopener noreferrer">
          Buy on ${escapeHtml(retailer.name)} ${ICONS.external}
        </a>`,
    )
    .join("");
}

function bookCard(book) {
  const cover = book.coverImageUrl || "/assets/books/placeholder.svg";
  const tags = book.tags
    .slice(0, 3)
    .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
    .join("");
  const hasDetail = Boolean(book.longDescription || book.shortDescription);
  const storeLinks = retailerLinks(book, { limit: 2 });

  return `
    <article class="book-card" data-tags="${escapeHtml(book.tags.join("||"))}" data-slug="${escapeHtml(book.slug)}">
      <div class="book-card__cover">
        <img src="${escapeHtml(cover)}" alt="Cover of ${escapeHtml(book.title)}" loading="lazy" decoding="async">
        ${book.featured ? '<span class="book-card__badge">Featured</span>' : ""}
      </div>
      <div class="book-card__body">
        <div class="book-card__meta">
          <span>${escapeHtml(yearOf(book))}</span>
          <span class="dot"></span>
          <span>${escapeHtml(book.author)}</span>
        </div>
        <h3 class="book-card__title">${escapeHtml(book.title)}</h3>
        <p class="book-card__desc">${escapeHtml(book.shortDescription)}</p>
        ${tags ? `<ul class="tag-list book-card__tags">${tags}</ul>` : ""}
        <div class="book-card__actions">
          ${storeLinks || '<span class="book-card__meta">Ask your local bookshop</span>'}
          ${
            hasDetail
              ? `<button type="button" class="details-btn" data-book-detail="${escapeHtml(book.slug)}">Details →</button>`
              : ""
          }
        </div>
      </div>
    </article>`;
}

/* -------------------------------------------------------------------------- */
/* Detail dialog                                                              */
/* -------------------------------------------------------------------------- */

function createDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "book-dialog";
  dialog.id = "book-dialog";
  dialog.setAttribute("aria-labelledby", "book-dialog-title");
  dialog.innerHTML = `
    <div class="book-dialog__inner">
      <button type="button" class="book-dialog__close" data-close-dialog aria-label="Close book details">${ICONS.close}</button>
      <div class="book-dialog__cover"><img alt="" data-dialog-cover></div>
      <div class="book-dialog__body">
        <div class="article-kicker" data-dialog-tags></div>
        <h2 id="book-dialog-title" data-dialog-title></h2>
        <p class="book-dialog__byline" data-dialog-byline></p>
        <div class="book-dialog__retailers" data-dialog-retailers></div>
        <div class="prose" data-dialog-description></div>
        <p class="book-dialog__note">Links open in a new tab. Retailer availability varies by region.</p>
      </div>
    </div>`;
  document.body.append(dialog);

  const close = () => dialog.close?.() ?? dialog.removeAttribute("open");
  dialog.querySelector("[data-close-dialog]").addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener("close", () => {
    document.body.style.removeProperty("overflow");
  });
  return dialog;
}

async function openBookDialog(book, dialog) {
  dialog.querySelector("[data-dialog-cover]").src =
    book.coverImageUrl || "/assets/books/placeholder.svg";
  dialog.querySelector("[data-dialog-cover]").alt = `Cover of ${book.title}`;
  dialog.querySelector("[data-dialog-title]").textContent = book.title;
  dialog.querySelector("[data-dialog-byline]").textContent = `${book.author} · ${yearOf(book)}`;
  dialog.querySelector("[data-dialog-tags]").innerHTML = book.tags
    .map((tag) => `<span class="tag tag--accent">${escapeHtml(tag)}</span>`)
    .join("");
  dialog.querySelector("[data-dialog-retailers]").innerHTML =
    retailerLinks(book, { limit: 8 }) ||
    '<span class="book-dialog__byline">No retailer links yet.</span>';

  const description = dialog.querySelector("[data-dialog-description]");
  description.innerHTML = "";
  if (book.longDescription) {
    await mountMarkdown(book.longDescription, description);
  } else {
    description.innerHTML = `<p>${escapeHtml(book.shortDescription)}</p>`;
  }

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
  document.body.style.overflow = "hidden";
  dialog.querySelector("[data-close-dialog]").focus();
}

/* -------------------------------------------------------------------------- */
/* Init                                                                       */
/* -------------------------------------------------------------------------- */

export async function initBooks() {
  const grid = document.getElementById("books-grid");
  if (!grid) return;

  const filterBar = document.getElementById("books-filter");
  const searchInput = document.getElementById("books-search");
  const demoSlot = document.getElementById("books-demo");
  const countNode = document.getElementById("books-count");
  const isArchive = document.body.dataset.page === "books";

  const { items: allBooks, demo, error } = await getBooks();
  let books = allBooks;

  if (!isArchive) {
    const featured = allBooks.filter((book) => book.featured);
    books = (featured.length ? featured : allBooks).slice(0, 4);
  }

  if (demo && demoSlot) {
    demoSlot.innerHTML = `
      <div class="demo-banner" role="status">
        ${ICONS.info}
        <span><strong class="text-accent">Demo content.</strong> Connect Firebase in
        <a href="/admin/">the dashboard</a> to load books from Firestore.</span>
      </div>`;
  }

  if (!books.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <strong>${error ? "Could not load books" : "No books yet"}</strong>
        ${error ? "Check the Firebase configuration and Firestore rules." : "Add your first book from the admin dashboard."}
      </div>`;
    if (filterBar) filterBar.hidden = true;
    if (searchInput) searchInput.closest(".search")?.setAttribute("hidden", "");
    return;
  }

  const dialog = createDialog();
  const bySlug = new Map(allBooks.map((book) => [book.slug, book]));
  let activeTag = "All";
  let query = "";

  const render = () => {
    const visible = books.filter((book) => {
      const matchesTag = activeTag === "All" || book.tags.includes(activeTag);
      const haystack = `${book.title} ${book.author} ${book.shortDescription} ${book.tags.join(" ")}`.toLowerCase();
      return matchesTag && haystack.includes(query);
    });

    grid.innerHTML = visible.length
      ? visible.map(bookCard).join("")
      : `<div class="empty-state"><strong>No books match</strong>Try another tag or search term.</div>`;

    if (countNode) {
      countNode.textContent = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;
    }

    grid.querySelectorAll(".book-card__cover img").forEach((img) => {
      img.addEventListener(
        "error",
        () => {
          if (img.dataset.fallback) return;
          img.dataset.fallback = "1";
          img.src = "/assets/books/placeholder.svg";
        },
        { once: true },
      );
    });
  };

  grid.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-book-detail]");
    if (!trigger) return;
    const book = bySlug.get(trigger.dataset.bookDetail);
    if (book) openBookDialog(book, dialog);
  });

  if (isArchive) {
    const tags = ["All", ...new Set(books.flatMap((book) => book.tags))];

    if (filterBar) {
      filterBar.innerHTML = tags
        .map(
          (tag) => `
            <li><button type="button" class="chip" data-book-tag="${escapeHtml(tag)}" aria-pressed="${tag === "All"}">
              ${escapeHtml(tag)}
            </button></li>`,
        )
        .join("");

      filterBar.addEventListener("click", (event) => {
        const button = event.target.closest("[data-book-tag]");
        if (!button) return;
        activeTag = button.dataset.bookTag;
        filterBar.querySelectorAll("[data-book-tag]").forEach((chip) => {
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
  }

  render();
}
