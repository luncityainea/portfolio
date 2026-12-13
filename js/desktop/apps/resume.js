/** Résumé — a document preview with download and print actions. */
import { profile, skillGroups } from "../data.js";
import { escapeHtml, hydrateImages, icon, notify, tagList } from "./shared.js";

function timelineMarkup(entries = []) {
  return entries
    .map(
      (entry) => `
        <article class="dx-resume__job">
          <div class="dx-resume__job-date">${escapeHtml(entry.date)}</div>
          <div>
            <h3>${escapeHtml(entry.role)}</h3>
            <p class="dx-muted">${[entry.organisation, entry.location].filter(Boolean).map(escapeHtml).join(" · ")}</p>
            <p>${escapeHtml(entry.description)}</p>
          </div>
        </article>`,
    )
    .join("");
}

function render(api) {
  const data = api.data || {};
  const timeline = data.timeline || [];

  api.content.innerHTML = `
    <div class="dx-scroll dx-resume">
      <header class="dx-resume__head">
        <div class="dx-resume__identity">
          <div class="dx-avatar dx-avatar--xl" aria-hidden="true">LA</div>
          <div>
            <p class="dx-eyebrow">Curriculum vitae</p>
            <h1>${escapeHtml(profile.fullName)}</h1>
            <p class="dx-resume__role">${escapeHtml(profile.role)} · ${escapeHtml(profile.focus)}</p>
            <p class="dx-muted">${escapeHtml(profile.location)} · <a href="mailto:${profile.email}">${profile.email}</a></p>
          </div>
        </div>
        <div class="dx-resume__actions">
          <a class="dx-btn dx-btn--primary" href="${profile.resume}" download="${escapeHtml(profile.resumeName)}">${icon("download")} Download PDF</a>
          <a class="dx-btn" href="${profile.resume}" target="_blank" rel="noopener noreferrer">${icon("external")} Open in tab</a>
          <button type="button" class="dx-btn dx-btn--ghost" data-print>${icon("file")} Print</button>
          <button type="button" class="dx-btn dx-btn--ghost" data-copy-email aria-label="Copy email">${icon("copy")}</button>
        </div>
      </header>

      <div class="dx-resume__grid">
        <section class="dx-panel dx-resume__preview">
          <header class="dx-panel__head">
            <span class="dx-panel__icon">${icon("resume")}</span>
            <div><h2>Document preview</h2><p>${escapeHtml(profile.resumeName)}</p></div>
            <a class="dx-link-btn" href="${profile.resume}" download="${escapeHtml(profile.resumeName)}">${icon("download")} Save</a>
          </header>
          <div class="dx-resume__frame">
            <iframe src="${profile.resume}#view=FitH" title="Résumé PDF preview" loading="lazy"></iframe>
            <noscript><a href="${profile.resume}">Download the résumé PDF</a></noscript>
          </div>
          <p class="dx-resume__hint">${icon("info")} If the preview is blank, use “Open in tab”. Some mobile browsers block embedded PDFs.</p>
        </section>

        <aside class="dx-resume__side">
          <section class="dx-panel">
            <header class="dx-panel__head">
              <span class="dx-panel__icon">${icon("user")}</span>
              <div><h2>Profile</h2><p>At a glance</p></div>
            </header>
            <div class="dx-prose">${profile.bio
              .slice(0, 2)
              .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
              .join("")}</div>
            <dl class="dx-facts dx-facts--compact">
              ${profile.facts
                .map(
                  ([label, value]) =>
                    `<div class="dx-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
                )
                .join("")}
            </dl>
          </section>

          <section class="dx-panel">
            <header class="dx-panel__head">
              <span class="dx-panel__icon">${icon("sparkles")}</span>
              <div><h2>Core skills</h2><p>Grouped by practice</p></div>
            </header>
            <div class="dx-resume__skills">
              ${skillGroups
                .map(
                  (group) => `
                    <div>
                      <h3>${escapeHtml(group.title)}</h3>
                      <div class="dx-tag-row">${tagList(group.items)}</div>
                    </div>`,
                )
                .join("")}
            </div>
          </section>
        </aside>
      </div>

      <section class="dx-panel">
        <header class="dx-panel__head">
          <span class="dx-panel__icon">${icon("clock")}</span>
          <div><h2>Experience &amp; education</h2><p>Recent positions and studies.</p></div>
        </header>
        <div class="dx-resume__timeline">${timelineMarkup(timeline)}</div>
      </section>
    </div>`;

  hydrateImages(api.content);

  api.content.querySelector("[data-print]")?.addEventListener("click", () => {
    const frame = api.content.querySelector(".dx-resume__frame iframe");
    try {
      frame?.contentWindow?.focus();
      frame?.contentWindow?.print();
    } catch {
      window.open(profile.resume, "_blank", "noopener");
    }
  });

  api.content.querySelector("[data-copy-email]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(profile.email);
      notify(`Copied ${profile.email}`, "success");
    } catch {
      notify(profile.email);
    }
  });
}

export default {
  id: "resume",
  title: "Résumé",
  icon: "resume",
  defaultSize: { width: 1000, height: 720 },
  minSize: { width: 500, height: 400 },
  mount(api) {
    render(api);
    api.onData = () => render(api);
    api.navigate = () => {};
  },
};
