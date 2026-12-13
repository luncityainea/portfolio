/** About Me — a Fluent profile card with bio, focus areas and experience. */
import { icon } from "../icons.js";
import { profile, skillGroups } from "../data.js";
import { escapeHtml, notify, tagList } from "./shared.js";

function factsMarkup() {
  return profile.facts
    .map(
      ([label, value]) =>
        `<div class="dx-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
    )
    .join("");
}

function skillsMarkup() {
  return skillGroups
    .map(
      (group) => `
        <article class="dx-skill-card">
          <header>
            <span class="dx-skill-card__icon">${icon(group.icon)}</span>
            <h3>${escapeHtml(group.title)}</h3>
          </header>
          <div class="dx-tag-row">${tagList(group.items)}</div>
        </article>`,
    )
    .join("");
}

function timelineMarkup(entries = []) {
  if (!entries.length) {
    return `<p class="dx-muted">Experience will appear here once it loads.</p>`;
  }
  return entries
    .map(
      (entry) => `
        <article class="dx-timeline__item">
          <span class="dx-timeline__date">${escapeHtml(entry.date)}</span>
          <div class="dx-timeline__body">
            <h3>${escapeHtml(entry.role)}</h3>
            <p class="dx-timeline__meta">${[entry.organisation, entry.location]
              .filter(Boolean)
              .map(escapeHtml)
              .join(" · ")}</p>
            <p>${escapeHtml(entry.description)}</p>
          </div>
        </article>`,
    )
    .join("");
}

function render(api) {
  const content = api.content;
  const data = api.data || {};
  const scroll = content.querySelector(".dx-scroll")?.scrollTop || 0;

  content.innerHTML = `
    <div class="dx-scroll dx-about">
      <section class="dx-about__hero">
        <div class="dx-about__identity">
          <div class="dx-avatar dx-avatar--xl" aria-hidden="true">LA<span class="dx-avatar__dot"></span></div>
          <div>
            <p class="dx-eyebrow">About me</p>
            <h1>${escapeHtml(profile.name)}</h1>
            <p class="dx-about__role">${escapeHtml(profile.role)} · ${escapeHtml(profile.focus)}</p>
            <p class="dx-about__place">${icon("pin")} ${escapeHtml(profile.location)}</p>
          </div>
        </div>
        <div class="dx-about__status">
          <span class="dx-pill dx-pill--live"><span class="dx-pill__dot"></span>${escapeHtml(profile.availability)}</span>
          <div class="dx-about__actions">
            <button type="button" class="dx-btn dx-btn--primary" data-open-app="contact">${icon("contact")} Contact me</button>
            <a class="dx-btn" href="${profile.resume}" download="${escapeHtml(profile.resumeName)}">${icon("download")} Résumé</a>
            <a class="dx-btn dx-btn--ghost" href="${profile.github}" target="_blank" rel="noopener noreferrer" aria-label="GitHub">${icon("github")}</a>
            <a class="dx-btn dx-btn--ghost" href="${profile.linkedin}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">${icon("linkedin")}</a>
          </div>
        </div>
      </section>

      <div class="dx-about__grid">
        <section class="dx-panel dx-panel--bio">
          <header class="dx-panel__head">
            <span class="dx-panel__icon">${icon("user")}</span>
            <div>
              <h2>The short version</h2>
              <p>Computer scientist, builder, writer.</p>
            </div>
          </header>
          <div class="dx-prose">
            ${profile.bio.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
          </div>
        </section>

        <aside class="dx-panel">
          <header class="dx-panel__head">
            <span class="dx-panel__icon">${icon("info")}</span>
            <div>
              <h2>At a glance</h2>
              <p>Current context</p>
            </div>
          </header>
          <dl class="dx-facts">${factsMarkup()}</dl>
          <button type="button" class="dx-link-btn" data-copy-email>${icon("copy")} Copy email address</button>
        </aside>
      </div>

      <section class="dx-panel">
        <header class="dx-panel__head">
          <span class="dx-panel__icon">${icon("sparkles")}</span>
          <div>
            <h2>Skills &amp; tools</h2>
            <p>What I reach for, grouped by discipline.</p>
          </div>
        </header>
        <div class="dx-skill-grid">${skillsMarkup()}</div>
      </section>

      <section class="dx-panel">
        <header class="dx-panel__head">
          <span class="dx-panel__icon">${icon("clock")}</span>
          <div>
            <h2>Experience &amp; education</h2>
            <p>Selected roles and studies.</p>
          </div>
        </header>
        <div class="dx-timeline">${timelineMarkup(data.timeline)}</div>
      </section>

      <footer class="dx-about__footer">
        <p>Prefer email? <a href="mailto:${profile.email}">${profile.email}</a></p>
        <p class="dx-muted">${profile.availability} · ${profile.location}</p>
      </footer>
    </div>
  `;

  content.querySelector(".dx-scroll").scrollTop = scroll;

  content.querySelectorAll("[data-open-app]").forEach((button) => {
    button.addEventListener("click", () => api.manager.open(button.dataset.openApp, { focus: true }));
  });

  const copy = content.querySelector("[data-copy-email]");
  copy?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
    } catch {
      const area = document.createElement("textarea");
      area.value = profile.email;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    copy.classList.add("is-copied");
    copy.innerHTML = `${icon("check")} Copied ${profile.email}`;
    notify("Email address copied to the clipboard.", "success");
    window.setTimeout(() => {
      copy.innerHTML = `${icon("copy")} Copy email address`;
      copy.classList.remove("is-copied");
    }, 2200);
  });
}

export default {
  id: "about",
  title: "About Me",
  icon: "about",
  defaultSize: { width: 960, height: 700 },
  minSize: { width: 420, height: 360 },
  mount(api) {
    render(api);
    api.onData = () => render(api);
  },
};
