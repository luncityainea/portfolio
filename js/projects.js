/** Public project showcase: Firestore data, category filtering, cards. */
import { getProjects } from "./api.js";
import { escapeHtml } from "./utils.js";

const ICONS = {
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>',
  github:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.42c.58.1.79-.25.79-.55v-2.15c-3.2.7-3.88-1.36-3.88-1.36-.53-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.41.36.78 1.06.78 2.14v3.17c0 .3.2.66.8.55A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.3-.9L12 3Z"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg>',
};

function projectCard(project) {
  const cover = project.coverImage || "/assets/projects/placeholder.svg";
  const tags = project.tech
    .slice(0, 6)
    .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
    .join("");

  const live = project.liveUrl
    ? `<a class="card-link" href="${escapeHtml(project.liveUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.arrow} Live demo</a>`
    : "";
  const repo = project.repoUrl
    ? `<a class="card-link" href="${escapeHtml(project.repoUrl)}" target="_blank" rel="noopener noreferrer">${ICONS.github} Source</a>`
    : "";
  const noLinks =
    !live && !repo
      ? '<span class="card-link card-link--muted">Write-up coming soon</span>'
      : "";

  return `
    <article class="project-card" data-category="${escapeHtml(project.category)}">
      <div class="project-card__cover">
        <img src="${escapeHtml(cover)}" alt="Cover art for ${escapeHtml(project.title)}" loading="lazy" decoding="async">
        <span class="project-card__category">${escapeHtml(project.category)}</span>
        ${project.featured ? `<span class="project-card__featured">${ICONS.star} Featured</span>` : ""}
      </div>
      <div class="project-card__body">
        <h3 class="project-card__title">${escapeHtml(project.title)}</h3>
        <p class="project-card__summary">${escapeHtml(project.summary)}</p>
        ${tags ? `<ul class="tag-list project-card__tech">${tags}</ul>` : ""}
        <div class="project-card__footer">
          ${live}${repo}${noLinks}
          <span class="spacer"></span>
        </div>
      </div>
    </article>
  `;
}

export async function initProjects() {
  const grid = document.getElementById("project-grid");
  if (!grid) return;

  const filterBar = document.getElementById("project-filters");
  const demoSlot = document.getElementById("projects-demo");
  const { items, demo, error } = await getProjects();

  if (demo && demoSlot) {
    demoSlot.innerHTML = `
      <div class="demo-banner" role="status">
        ${ICONS.info}
        <span><strong class="text-accent">Demo content.</strong> Connect Firebase in
        <a href="/admin/">the dashboard</a> to load projects from Firestore.</span>
      </div>`;
  }

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <strong>${error ? "Could not load projects" : "No projects yet"}</strong>
        ${error ? "Check the Firebase configuration and Firestore rules." : "Add your first project from the admin dashboard."}
      </div>`;
    if (filterBar) filterBar.hidden = true;
    return;
  }

  grid.innerHTML = items.map(projectCard).join("");

  // Replace broken covers with the neutral placeholder.
  grid.querySelectorAll(".project-card__cover img").forEach((img) => {
    img.addEventListener(
      "error",
      () => {
        if (img.dataset.fallback) return;
        img.dataset.fallback = "1";
        img.src = "/assets/projects/placeholder.svg";
      },
      { once: true },
    );
  });

  if (!filterBar) return;

  const counts = new Map();
  items.forEach((project) => {
    counts.set(project.category, (counts.get(project.category) || 0) + 1);
  });
  const categories = ["All", ...counts.keys()];

  filterBar.innerHTML = categories
    .map((category) => {
      const count = category === "All" ? items.length : counts.get(category);
      return `<li><button type="button" class="chip" data-filter="${escapeHtml(category)}" aria-pressed="${category === "All"}">
        ${escapeHtml(category)} <span class="chip__count">${count}</span>
      </button></li>`;
    })
    .join("");

  filterBar.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    const filter = button.dataset.filter;

    filterBar.querySelectorAll("[data-filter]").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip === button));
    });

    let visible = 0;
    grid.querySelectorAll(".project-card").forEach((card) => {
      const show = filter === "All" || card.dataset.category === filter;
      card.hidden = !show;
      if (show) visible += 1;
    });

    let empty = grid.querySelector(".empty-state--filter");
    if (!visible) {
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "empty-state empty-state--filter";
        empty.innerHTML =
          "<strong>Nothing in this category yet</strong>Try another filter.";
        grid.append(empty);
      }
      empty.hidden = false;
    } else if (empty) {
      empty.hidden = true;
    }
  });

  // Allow deep links like /#work?category=Security (and keep it simple).
  const wanted = new URLSearchParams(window.location.search).get("category");
  if (wanted && categories.includes(wanted)) {
    filterBar.querySelector(`[data-filter="${CSS.escape(wanted)}"]`)?.click();
  }
}
