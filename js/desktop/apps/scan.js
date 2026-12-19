/** LunScan — local file converter hosted at /lunscan/. */
import { icon, notify } from "./shared.js";

const APP_ROOT = "/lunscan/";
const SRC = `${APP_ROOT}index.html`;

function render(api) {
  api.content.innerHTML = `
    <div class="dx-scan">
      <div class="dx-scan__bar">
        <div class="dx-scan__label">
          ${icon("scan")}
          <span><strong>LunScan</strong><small>Privacy-first local file converter</small></span>
        </div>
        <div class="dx-scan__actions">
          <button type="button" class="dx-btn dx-btn--sm" data-scan-reload title="Reload LunScan">${icon("refresh")} Reload</button>
          <a class="dx-btn dx-btn--sm dx-btn--primary" href="${SRC}" target="_blank" rel="noopener noreferrer" title="Open LunScan in a new tab">${icon("external")} Full screen</a>
        </div>
      </div>
      <iframe class="dx-scan__frame" data-scan-frame src="${SRC}" title="LunScan file converter"></iframe>
    </div>`;

  const frame = api.content.querySelector("[data-scan-frame]");
  api.content.querySelector("[data-scan-reload]")?.addEventListener("click", () => {
    try { frame.contentWindow.location.reload(); } catch { frame.src = SRC; }
    notify("LunScan reloaded.", "success");
  });
}

export default {
  id: "scan",
  title: "LunScan",
  icon: "scan",
  defaultSize: { width: 1280, height: 860 },
  minSize: { width: 640, height: 500 },
  mount(api) {
    render(api);
    api.onData = () => {};
    api.navigate = () => {
      const frame = api.content.querySelector("[data-scan-frame]");
      if (frame) frame.src = SRC;
    };
  },
};
