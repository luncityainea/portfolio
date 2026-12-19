/** Luntyping — the precision typing trainer hosted at /typing/. */
import { icon, notify } from "./shared.js";

const APP_ROOT = "/typing/";

function frameSrc(route = {}) {
  const pages = new Set([
    "index.html",
    "trainer.html",
    "lessons.html",
    "custom.html",
    "progress.html",
  ]);
  const page = pages.has(route.page) ? route.page : "index.html";
  return `${APP_ROOT}${page}`;
}

function render(api, route) {
  const src = frameSrc(route);
  api.content.innerHTML = `
    <div class="dx-typing">
      <div class="dx-typing__bar">
        <div class="dx-typing__label">
          ${icon("typing")}
          <span><strong>Luntyping</strong><small>Precision typing trainer · LT-80</small></span>
        </div>
        <div class="dx-typing__actions">
          <button type="button" class="dx-btn dx-btn--sm" data-typing-reload title="Reload the trainer">${icon("refresh")} Reload</button>
          <a class="dx-btn dx-btn--sm dx-btn--primary" href="${src}" target="_blank" rel="noopener noreferrer" title="Open the trainer in a new tab">${icon("external")} Full screen</a>
        </div>
      </div>
      <iframe class="dx-typing__frame" data-typing-frame src="${src}" title="Luntyping precision typing trainer"></iframe>
    </div>`;

  const frame = api.content.querySelector("[data-typing-frame]");
  const link = api.content.querySelector(".dx-typing__actions a");

  api.content.querySelector("[data-typing-reload]")?.addEventListener("click", () => {
    try {
      frame.contentWindow.location.reload();
    } catch {
      frame.src = frameSrc();
    }
    notify("Typing trainer reloaded.", "success");
  });

  api.onFrameLoad = () => {
    // Keep the full-screen link in step with in-frame navigation.
    try {
      const url = new URL(frame.contentWindow.location.href);
      if (url.origin === window.location.origin && url.pathname.startsWith(APP_ROOT)) {
        link.href = url.href;
      }
    } catch {
      /* Cross-origin or not yet loaded — keep the default link. */
    }
  };
  frame.addEventListener("load", api.onFrameLoad);
}

export default {
  id: "typing",
  title: "Luntyping",
  icon: "typing",
  defaultSize: { width: 1180, height: 820 },
  minSize: { width: 640, height: 480 },
  mount(api) {
    render(api, api.route);
    api.onData = () => {};
    api.navigate = (route) => {
      const frame = api.content.querySelector("[data-typing-frame]");
      const link = api.content.querySelector(".dx-typing__actions a");
      if (!frame) return;
      frame.src = frameSrc(route);
      if (link) link.href = frameSrc(route);
    };
  },
};
