/** Lunkanban — the corkboard Kanban app hosted at /kanban/. */
import { icon, notify } from "./shared.js";

const APP_ROOT = "/kanban/";
const SRC = `${APP_ROOT}index.html`;

function render(api) {
  api.content.innerHTML = `
    <div class="dx-kanban">
      <div class="dx-kanban__bar">
        <div class="dx-kanban__label">
          ${icon("kanban")}
          <span><strong>Lunkanban</strong><small>Pin your work · flow without friction</small></span>
        </div>
        <div class="dx-kanban__actions">
          <button type="button" class="dx-btn dx-btn--sm" data-kanban-reload title="Reload the board">${icon("refresh")} Reload</button>
          <a class="dx-btn dx-btn--sm dx-btn--primary" href="${SRC}" target="_blank" rel="noopener noreferrer" title="Open the board in a new tab">${icon("external")} Full screen</a>
        </div>
      </div>
      <iframe class="dx-kanban__frame" data-kanban-frame src="${SRC}" title="Lunkanban board"></iframe>
    </div>`;

  const frame = api.content.querySelector("[data-kanban-frame]");

  api.content.querySelector("[data-kanban-reload]")?.addEventListener("click", () => {
    try {
      frame.contentWindow.location.reload();
    } catch {
      frame.src = SRC;
    }
    notify("Lunkanban board reloaded.", "success");
  });
}

export default {
  id: "kanban",
  title: "Lunkanban",
  icon: "kanban",
  defaultSize: { width: 1280, height: 840 },
  minSize: { width: 640, height: 480 },
  mount(api) {
    render(api);
    api.onData = () => {};
    api.navigate = () => {
      const frame = api.content.querySelector("[data-kanban-frame]");
      if (frame) frame.src = SRC;
    };
  },
};
