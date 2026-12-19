/** Nokia 3310 Snake — the classic game hosted at /snake/. */
import { icon, notify } from "./shared.js";

const APP_ROOT = "/snake/";
const SRC = `${APP_ROOT}index.html`;

function render(api) {
  api.content.innerHTML = `
    <div class="dx-snake">
      <div class="dx-snake__bar">
        <div class="dx-snake__label">
          ${icon("snake")}
          <span><strong>Nokia 3310 Snake</strong><small>The classic snake, on a classic phone</small></span>
        </div>
        <div class="dx-snake__actions">
          <button type="button" class="dx-btn dx-btn--sm" data-snake-reload title="Reload the game">${icon("refresh")} Reload</button>
          <a class="dx-btn dx-btn--sm dx-btn--primary" href="${SRC}" target="_blank" rel="noopener noreferrer" title="Open the game in a new tab">${icon("external")} Full screen</a>
        </div>
      </div>
      <iframe class="dx-snake__frame" data-snake-frame src="${SRC}" title="Nokia 3310 Snake game"></iframe>
    </div>`;

  const frame = api.content.querySelector("[data-snake-frame]");
  api.content.querySelector("[data-snake-reload]")?.addEventListener("click", () => {
    try { frame.contentWindow.location.reload(); } catch { frame.src = SRC; }
    notify("Snake reloaded.", "success");
  });
}

export default {
  id: "snake",
  title: "Snake",
  icon: "snake",
  defaultSize: { width: 520, height: 860 },
  minSize: { width: 380, height: 620 },
  mount(api) {
    render(api);
    api.onData = () => {};
    api.navigate = () => {
      const frame = api.content.querySelector("[data-snake-frame]");
      if (frame) frame.src = SRC;
    };
  },
};
