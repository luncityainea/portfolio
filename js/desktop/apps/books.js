/** Books — a shelf and detail reader for the independent books. */
import { mountMarkdown } from "../../markdown.js";
import { findBook } from "../data.js";
import { formatDate } from "../../utils.js";
import {
  desktopUrl,
  emptyState,
  escapeHtml,
  hydrateImages,
  icon,
  notify,
  safeUrl,
  tagList,
} from "./shared.js";

const coverFor = (book) =>
  safeUrl(book.coverImageUrl) || "/assets/books/placeholder.svg";

function yearOf(book) {
  if (!book.publishedDate) return "";
  const date = new Date(book.publishedDate);
  return Number.isNaN(date.getTime()) ? book.publishedDate : String(date.getFullYear());
}

function bookCard(book) {
  return `
    <article class="dx-book-card" data-book="${escapeHtml(book.slug)}" tabindex="0" role="button" aria-label="Open ${escapeHtml(book.title)}">
      <div class="dx-book-card__cover">
        <img src="${escapeHtml(coverFor(book))}" alt="" loading="lazy" data-fallback="/assets/books/placeholder.svg" />
        ${book.featured ? `<span class="dx-book-card__badge">${icon("star")}</span>` : ""}
      </div>
      <div class="dx-book-card__body">
        <h2>${escapeHtml(book.title)}</h2>
        <p class="dx-book-card__author">${escapeHtml(book.author)}${yearOf(book) ? ` · ${escapeHtml(yearOf(book))}` : ""}</p>
        <p class="dx-book-card__desc">${escapeHtml(book.shortDescription)}</p>
        <div class="dx-tag-row">${tagList(book.tags.slice(0, 3))}</div>
        <span class="dx-book-card__open">Details ${icon("arrowRight")}</span>
      </div>
    </article>`;
}

function renderDetail(api, book) {
  const cover = coverFor(book);
  const retailers = book.retailers || [];
  api.content.innerHTML = `
    <div class="dx-scroll dx-book-detail">
      <div class="dx-reader-bar">
        <button type="button" class="dx-btn dx-btn--subtle" data-back>${icon("back")} All books</button>
        <div class="dx-reader-bar__actions">
          <button type="button" class="dx-icon-btn" data-copy-link title="Copy link" aria-label="Copy link">${icon("link")}</button>
        </div>
      </div>

      <article class="dx-book-hero">
        <div class="dx-book-hero__cover">
          <img src="${escapeHtml(cover)}" alt="Cover of ${escapeHtml(book.title)}" data-fallback="/assets/books/placeholder.svg" />
        </div>
        <div class="dx-book-hero__text">
          <p class="dx-eyebrow">${book.featured ? "Featured book" : "Independent book"}${yearOf(book) ? ` · ${escapeHtml(yearOf(book))}` : ""}</p>
          <h1>${escapeHtml(book.title)}</h1>
          <p class="dx-book-hero__author">by ${escapeHtml(book.author)}</p>
          <p class="dx-book-hero__desc">${escapeHtml(book.shortDescription)}</p>
          <div class="dx-tag-row">${tagList(book.tags, "dx-chip")}</div>
          <div class="dx-book-hero__actions">
            ${retailers
              .map((retailer) => {
                const url = safeUrl(retailer.url);
                return url
                  ? `<a class="dx-btn ${retailer === retailers[0] ? "dx-btn--primary" : ""}" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${icon("external")} ${escapeHtml(retailer.name)}</a>`
                  : "";
              })
              .join("") || `<span class="dx-muted">Retailers will be listed soon.</span>`}
          </div>
        </div>
      </article>

      <section class="dx-panel dx-book-about">
        <header class="dx-panel__head">
          <span class="dx-panel__icon">${icon("books")}</span>
          <div><h2>About this book</h2><p>Long description and publishing details.</p></div>
        </header>
        <div class="dx-prose prose" data-book-prose>${emptyState("Loading…", "Rendering the book description.", "books")}</div>
        <dl class="dx-facts dx-facts--wide">
          <div class="dx-fact"><dt>Author</dt><dd>${escapeHtml(book.author)}</dd></div>
          <div class="dx-fact"><dt>Published</dt><dd>${book.publishedDate ? formatDate(book.publishedDate) : "—"}</dd></div>
          <div class="dx-fact"><dt>Retailers</dt><dd>${retailers.length || "—"}</dd></div>
        </dl>
      </section>
    </div>`;

  const token = ++api.state.renderToken;
  const target = api.content.querySelector("[data-book-prose]");
  mountMarkdown(book.longDescription || book.shortDescription, target).then(() => {
    if (token !== api.state.renderToken) return;
    target.querySelectorAll("img").forEach((img) => (img.loading = "lazy"));
  });

  api.content.querySelector("[data-back]")?.addEventListener("click", () => {
    api.setRoute({ app: "books" });
    render(api);
  });
  api.content.querySelector("[data-copy-link]")?.addEventListener("click", async () => {
    const url = desktopUrl({ app: "books", book: book.slug });
    try {
      await navigator.clipboard.writeText(url);
      notify("Book link copied.", "success");
    } catch {
      notify(url);
    }
  });
}

function render(api) {
  const data = api.data || {};
  const state = api.state;
  const route = api.route || {};

  if (!data.books) {
    api.content.innerHTML = `<div class="dx-loading"><span class="dx-spinner"></span> Loading books…</div>`;
    return;
  }

  if (route.book) {
    const book = findBook(data, route.book);
    if (!book) {
      api.content.innerHTML = `<div class="dx-scroll">${emptyState(
        "Book not found",
        "This title may no longer be listed.",
        "warning",
      )}<div class="dx-center"><button type="button" class="dx-btn" data-back>${icon("back")} All books</button></div></div>`;
      api.content.querySelector("[data-back]")?.addEventListener("click", () => {
        api.setRoute({ app: "books" });
        render(api);
      });
      return;
    }
    renderDetail(api, book);
    return;
  }

  const books = data.books;
  const scroll = api.content.querySelector(".dx-books")?.scrollTop || 0;
  api.content.innerHTML = `
    <div class="dx-scroll dx-books">
      <header class="dx-blog-hero dx-books__hero">
        <div>
          <p class="dx-eyebrow">Independent publishing</p>
          <h1>Books</h1>
          <p class="dx-blog-hero__lead">Longer arguments about systems, security and the craft of building software — written to be read slowly.</p>
        </div>
        <div class="dx-blog-hero__stat"><strong>${books.length}</strong><span>titles on the shelf</span></div>
      </header>
      <div class="dx-book-grid">
        ${
          books.length
            ? books.map(bookCard).join("")
            : emptyState("No books yet", "New titles will appear here.", "books")
        }
      </div>
    </div>`;

  hydrateImages(api.content);
  api.content.querySelectorAll("[data-book]").forEach((card) => {
    const open = () => {
      api.setRoute({ app: "books", book: card.dataset.book });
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

  const root = api.content.querySelector(".dx-books");
  if (root) root.scrollTop = scroll;
}

export default {
  id: "books",
  title: "Books",
  icon: "books",
  defaultSize: { width: 980, height: 700 },
  minSize: { width: 460, height: 380 },
  mount(api) {
    api.state = { renderToken: 0 };
    render(api);
    api.onData = () => render(api);
    api.navigate = () => render(api);
  },
};
