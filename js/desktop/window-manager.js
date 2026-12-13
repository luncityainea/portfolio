/**
 * A small Windows 11 style window manager: drag, resize, focus, minimize,
 * maximize, restore and close. The manager is deliberately framework-free and
 * only knows about DOM geometry, not about the apps it hosts.
 */
import { icon } from "./icons.js";

const HANDLES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
const CASCADE = 30;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class WindowManager {
  constructor({ layer, apps, onChange, onRoute, isMobile }) {
    this.layer = layer;
    this.apps = apps;
    this.onChange = onChange || (() => {});
    this.onRoute = onRoute || (() => {});
    this.isMobile = isMobile || (() => false);
    this.windows = new Map();
    this.zCounter = 10;
    this.activeId = null;
    this.openCount = 0;
    this.drag = null;
    this.resize = null;

    window.addEventListener("resize", () => this.clampAll(), { passive: true });
    document.addEventListener("pointerdown", (event) => {
      if (this.activeId && !event.target.closest(".desktop-window")) {
        this.blur();
      }
    });
  }

  register(app) {
    this.apps.set(app.id, app);
    return this;
  }

  get(id) {
    return this.windows.get(id) || null;
  }

  has(id) {
    return this.windows.has(id);
  }

  running() {
    return [...this.windows.values()];
  }

  activeRoute() {
    const win = this.windows.get(this.activeId);
    return win?.route || null;
  }

  layerSize() {
    return {
      width: this.layer.clientWidth,
      height: this.layer.clientHeight,
    };
  }

  defaultRect(app) {
    const { width, height } = this.layerSize();
    const mobile = this.isMobile();
    if (mobile) return { left: 0, top: 0, width, height };
    const minWidth = Math.min(app.defaultSize?.width || 900, width - 32);
    const minHeight = Math.min(app.defaultSize?.height || 620, height - 32);
    const w = Math.max(Math.min(minWidth, width - 40), Math.min(340, width - 16));
    const h = Math.max(Math.min(minHeight, height - 40), Math.min(240, height - 16));
    const offset = (this.openCount % 6) * CASCADE;
    return {
      left: clamp((width - w) / 2 + offset, 8, Math.max(8, width - w - 8)),
      top: clamp((height - h) / 2 - 8 + offset, 8, Math.max(8, height - h - 8)),
      width: w,
      height: h,
    };
  }

  open(id, { route = null, focus = true } = {}) {
    const app = this.apps.get(id);
    if (!app) {
      console.warn("[desktop] Unknown app:", id);
      return null;
    }

    // Touch layouts show one full-screen app at a time.
    if (this.isMobile()) {
      this.windows.forEach((win, winId) => {
        if (winId === id) return;
        win.api?.destroy?.();
        win.root.remove();
        this.windows.delete(winId);
        if (this.activeId === winId) this.activeId = null;
      });
    }

    const existing = this.windows.get(id);
    if (existing) {
      if (route) {
        existing.route = { ...route };
        existing.api?.navigate?.(route);
      }
      if (focus) this.focus(id, { restore: true });
      return existing;
    }

    const rect = this.defaultRect(app);
    const root = document.createElement("section");
    root.className = "desktop-window is-opening";
    root.dataset.window = id;
    root.tabIndex = -1;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", app.title);
    root.style.left = `${rect.left}px`;
    root.style.top = `${rect.top}px`;
    root.style.width = `${rect.width}px`;
    root.style.height = `${rect.height}px`;

    const appIcon = app.icon || "file";
    root.innerHTML = `
      <header class="window-titlebar" data-drag-handle>
        <span class="window-titlebar__icon" data-app-icon>${icon(appIcon)}</span>
        <span class="window-titlebar__text" data-window-title>${app.title}</span>
        <div class="window-controls">
          <button type="button" class="window-control" data-window-action="minimize" aria-label="Minimize" title="Minimize">${icon("minimize")}</button>
          <button type="button" class="window-control" data-window-action="maximize" aria-label="Maximize" title="Maximize">${icon("maximize")}</button>
          <button type="button" class="window-control window-control--close" data-window-action="close" aria-label="Close" title="Close">${icon("close")}</button>
        </div>
      </header>
      <div class="window-content" data-window-content></div>
      <div class="window-resizers" aria-hidden="true">
        ${HANDLES.map((dir) => `<span class="window-resizer" data-resize="${dir}"></span>`).join("")}
      </div>
    `;

    const content = root.querySelector("[data-window-content]");
    const titleNode = root.querySelector("[data-window-title]");
    const maxButton = root.querySelector('[data-window-action="maximize"]');

    const state = {
      id,
      app,
      root,
      content,
      titleNode,
      maxButton,
      rect,
      route: route || { app: id },
      minimized: false,
      maximized: false,
      api: null,
      previousRect: null,
    };

    const api = {
      id,
      app,
      manager: this,
      root,
      content,
      get route() {
        return state.route;
      },
      get data() {
        return state.data;
      },
      setTitle: (title) => {
        state.titleNode.textContent = title;
        root.setAttribute("aria-label", title);
      },
      setRoute: (nextRoute, options = {}) => {
        state.route = { ...nextRoute };
        this.onRoute(state.route, { ...options, id });
      },
      close: () => this.close(id),
      minimize: () => this.minimize(id),
      toggleMaximize: () => this.toggleMaximize(id),
      isMobile: () => this.isMobile(),
    };

    state.api = api;
    state.data = this.data;
    this.windows.set(id, state);
    this.openCount += 1;

    // Controls + titlebar gestures.
    root.querySelectorAll("[data-window-action]").forEach((button) => {
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        const action = button.dataset.windowAction;
        if (action === "minimize") this.minimize(id);
        if (action === "maximize") this.toggleMaximize(id);
        if (action === "close") this.close(id);
      });
    });

    const titlebar = root.querySelector("[data-drag-handle]");
    titlebar.addEventListener("pointerdown", (event) => this.beginDrag(event, state));
    titlebar.addEventListener("dblclick", (event) => {
      if (event.target.closest("button")) return;
      this.toggleMaximize(id);
    });

    root.querySelectorAll("[data-resize]").forEach((handle) => {
      handle.addEventListener("pointerdown", (event) =>
        this.beginResize(event, state, handle.dataset.resize),
      );
    });

    root.addEventListener("pointerdown", () => this.focus(id), { capture: true });

    this.layer.append(root);
    this.focus(id);

    // Mount after insertion so apps can measure their content.
    Promise.resolve(app.mount(api)).catch((error) => {
      console.error(`[desktop] ${id} failed to mount:`, error);
      content.innerHTML = `<div class="app-error"><strong>This app could not load</strong><span>${String(error?.message || error)}</span></div>`;
    });

    window.requestAnimationFrame(() => root.classList.remove("is-opening"));
    this.emit();
    return state;
  }

  focus(id, { restore = false } = {}) {
    const state = this.windows.get(id);
    if (!state) return;

    if (state.minimized && restore) {
      state.minimized = false;
      state.root.classList.remove("is-minimized");
    }

    this.activeId = id;
    this.zCounter += 1;
    state.root.style.zIndex = String(this.zCounter);
    this.windows.forEach((win) => {
      win.root.classList.toggle("is-active", win.id === id);
    });
    this.emit();
  }

  blur() {
    if (!this.activeId) return;
    this.activeId = null;
    this.windows.forEach((win) => win.root.classList.remove("is-active"));
    this.emit();
  }

  minimize(id) {
    const state = this.windows.get(id);
    if (!state) return;
    state.minimized = true;
    state.root.classList.add("is-minimized");
    if (this.activeId === id) this.activeId = null;
    this.emit();
  }

  toggleMaximize(id) {
    const state = this.windows.get(id);
    if (!state || this.isMobile()) return;

    state.maximized = !state.maximized;
    state.root.classList.toggle("is-maximized", state.maximized);
    const button = state.maxButton;
    button.innerHTML = icon(state.maximized ? "restore" : "maximize");
    button.setAttribute("aria-label", state.maximized ? "Restore" : "Maximize");
    button.title = state.maximized ? "Restore" : "Maximize";
    if (state.maximized) this.focus(id);
    this.emit();
  }

  close(id) {
    const state = this.windows.get(id);
    if (!state) return;
    state.api?.destroy?.();
    state.root.classList.add("is-closing");
    window.setTimeout(() => {
      state.root.remove();
      this.windows.delete(id);
      if (this.activeId === id) {
        this.activeId = null;
        const next = [...this.windows.values()]
          .filter((win) => !win.minimized)
          .sort((a, b) => Number(b.root.style.zIndex) - Number(a.root.style.zIndex))[0];
        if (next) this.focus(next.id);
      }
      this.emit();
    }, 150);
  }

  beginDrag(event, state) {
    if (event.button !== 0 || this.isMobile()) return;
    if (event.target.closest("button")) return;
    if (state.maximized) return;
    event.preventDefault();

    const rect = state.root.getBoundingClientRect();
    this.drag = {
      id: state.id,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left - this.layer.getBoundingClientRect().left,
      top: rect.top - this.layer.getBoundingClientRect().top,
      width: rect.width,
      height: rect.height,
      pointerId: event.pointerId,
    };
    document.body.classList.add("is-dragging");
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* Synthetic or already-released pointers are fine: window listeners
         below still receive the move/up events. */
    }

    const move = (moveEvent) => this.onDrag(moveEvent);
    const end = () => {
      this.drag = null;
      document.body.classList.remove("is-dragging");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  onDrag(event) {
    if (!this.drag) return;
    const { width: layerWidth, height: layerHeight } = this.layerSize();
    const { width, height, startX, startY, left, top } = this.drag;
    const nextLeft = clamp(
      left + (event.clientX - startX),
      0,
      Math.max(0, layerWidth - width),
    );
    const nextTop = clamp(
      top + (event.clientY - startY),
      0,
      Math.max(0, layerHeight - Math.min(height, 48)),
    );
    const state = this.windows.get(this.drag.id);
    if (!state) return;
    state.root.style.left = `${nextLeft}px`;
    state.root.style.top = `${nextTop}px`;
  }

  beginResize(event, state, direction) {
    if (event.button !== 0 || this.isMobile() || state.maximized) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = state.root.getBoundingClientRect();
    const layerRect = this.layer.getBoundingClientRect();
    this.resize = {
      id: state.id,
      direction,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left - layerRect.left,
      top: rect.top - layerRect.top,
      width: rect.width,
      height: rect.height,
    };
    document.body.classList.add("is-resizing");
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* See beginDrag. */
    }

    const move = (moveEvent) => this.onResize(moveEvent);
    const end = () => {
      this.resize = null;
      document.body.classList.remove("is-resizing");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  onResize(event) {
    if (!this.resize) return;
    const state = this.windows.get(this.resize.id);
    if (!state) return;
    const app = state.app;
    const { width: layerWidth, height: layerHeight } = this.layerSize();
    const minWidth = Math.min(app.minSize?.width || 360, layerWidth);
    const minHeight = Math.min(app.minSize?.height || 260, layerHeight);
    const dir = this.resize.direction;
    const dx = event.clientX - this.resize.startX;
    const dy = event.clientY - this.resize.startY;

    let { left, top, width, height } = this.resize;

    if (dir.includes("e")) width = clamp(this.resize.width + dx, minWidth, layerWidth - left);
    if (dir.includes("s")) height = clamp(this.resize.height + dy, minHeight, layerHeight - top);
    if (dir.includes("w")) {
      const nextWidth = clamp(this.resize.width - dx, minWidth, this.resize.left + this.resize.width);
      left = this.resize.left + this.resize.width - nextWidth;
      width = nextWidth;
    }
    if (dir.includes("n")) {
      const nextHeight = clamp(this.resize.height - dy, minHeight, this.resize.top + this.resize.height);
      top = this.resize.top + this.resize.height - nextHeight;
      height = nextHeight;
    }

    state.root.style.left = `${clamp(left, 0, layerWidth - minWidth)}px`;
    state.root.style.top = `${clamp(top, 0, layerHeight - minHeight)}px`;
    state.root.style.width = `${width}px`;
    state.root.style.height = `${height}px`;
  }

  clampAll() {
    const { width: layerWidth, height: layerHeight } = this.layerSize();
    this.windows.forEach((state) => {
      if (this.isMobile() || state.maximized) return;
      const rect = state.root.getBoundingClientRect();
      const width = Math.min(rect.width, layerWidth);
      const height = Math.min(rect.height, layerHeight);
      const left = clamp(
        Number.parseFloat(state.root.style.left) || 0,
        0,
        Math.max(0, layerWidth - width),
      );
      const top = clamp(
        Number.parseFloat(state.root.style.top) || 0,
        0,
        Math.max(0, layerHeight - 48),
      );
      state.root.style.left = `${left}px`;
      state.root.style.top = `${top}px`;
      state.root.style.width = `${width}px`;
      state.root.style.height = `${height}px`;
    });
  }

  setData(data) {
    this.data = data;
    this.windows.forEach((state) => {
      state.data = data;
      state.api?.onData?.(data);
    });
  }

  emit() {
    this.onChange?.({
      windows: [...this.windows.values()],
      activeId: this.activeId,
    });
  }
}
