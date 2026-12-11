/** Homepage timeline: renders the admin-managed entries from Firestore. */
import { getTimeline } from "./api.js";
import { escapeHtml } from "./utils.js";

function timelineItem(entry) {
  const organisation = entry.organisation
    ? ` <span>— ${escapeHtml(entry.organisation)}</span>`
    : "";
  const description = entry.description
    ? `<p class="timeline__desc">${escapeHtml(entry.description)}</p>`
    : "";
  const location = entry.location
    ? `<div class="timeline__where">${escapeHtml(entry.location)}</div>`
    : "";

  return `
    <div class="timeline__item">
      <div class="timeline__date">${escapeHtml(entry.date)}</div>
      <div>
        <div class="timeline__title">${escapeHtml(entry.role)}${organisation}</div>
        ${description}
      </div>
      ${location}
    </div>
  `;
}

export async function initTimeline() {
  const container = document.getElementById("timeline");
  if (!container) return;

  const { entries, saved } = await getTimeline();

  // Until an admin imports the built-in entries, keep the static markup so
  // the section still works without JavaScript or before Firebase is set up.
  if (!saved) return;

  if (!entries.length) {
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.innerHTML = entries.map(timelineItem).join("");
}
