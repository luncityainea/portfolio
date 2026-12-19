/*
 * luncity Ainea — service worker.
 *
 * Bump CACHE_VERSION whenever the precached shell changes. The browser
 * revalidates this file on every visit, installs the new worker, and the
 * worker activates immediately. js/pwa.js then reloads once so open tabs pick
 * up the new shell without a manual hard refresh.
 */
const CACHE_VERSION = "2026-12-15.7";
const CACHE_PREFIX = "luncity-portfolio";
const PRECACHE = `${CACHE_PREFIX}-shell-${CACHE_VERSION}`;
const PAGES = `${CACHE_PREFIX}-pages-${CACHE_VERSION}`;
const RUNTIME = `${CACHE_PREFIX}-runtime-${CACHE_VERSION}`;
const CURRENT_CACHES = new Set([PRECACHE, PAGES, RUNTIME]);

const FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap";
const FIREBASE_SDK = "https://www.gstatic.com/firebasejs/10.12.2";
const CDN_MODULES = [
  "https://cdn.jsdelivr.net/npm/marked@12.0.2/lib/marked.esm.js",
  "https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/es/highlight.min.js",
  "https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.es.mjs",
];

const CORE_ASSETS = [
  "/",
  "/index.html",
  "/books.html",
  "/blog.html",
  "/blog-post.html",
  "/offline.html",
  "/404.html",
  "/manifest.webmanifest",
  "/css/styles.css",
  "/css/desktop.css",
  "/css/admin.css",
  "/js/main.js",
  "/js/site.js",
  "/js/utils.js",
  "/js/ui.js",
  "/js/projects.js",
  "/js/blog.js",
  "/js/books.js",
  "/js/timeline.js",
  "/js/markdown.js",
  "/js/api.js",
  "/js/firebase.js",
  "/js/firebase-config.js",
  "/js/data/sample.js",
  "/js/pwa.js",
  "/js/desktop/main.js",
  "/js/desktop/data.js",
  "/js/desktop/icons.js",
  "/js/desktop/window-manager.js",
  "/js/desktop/apps/shared.js",
  "/js/desktop/apps/about.js",
  "/js/desktop/apps/blog.js",
  "/js/desktop/apps/books.js",
  "/js/desktop/apps/contact.js",
  "/js/desktop/apps/explorer.js",
  "/js/desktop/apps/resume.js",
  "/js/desktop/apps/terminal.js",
  "/js/desktop/apps/typing.js",
  "/js/desktop/apps/kanban.js",
  "/js/desktop/apps/scan.js",
  "/js/desktop/apps/snake.js",
  "/js/desktop/apps/vscode.js",
  "/js/admin/auth.js",
  "/js/admin/ui.js",
  "/js/admin/login.js",
  "/js/admin/dashboard.js",
  "/js/admin/projects.js",
  "/js/admin/posts.js",
  "/js/admin/books.js",
  "/js/admin/editor.js",
  "/js/admin/timeline.js",
  "/js/admin/media.js",
  "/admin/login.html",
  "/admin/index.html",
  "/admin/projects.html",
  "/admin/posts.html",
  "/admin/books.html",
  "/admin/editor.html",
  "/admin/timeline.html",
  "/assets/favicon.svg",
  "/assets/favicon.ico",
  "/assets/og-cover.svg",
  "/assets/resume.pdf",
  "/assets/icons/icon-16.png",
  "/assets/icons/icon-32.png",
  "/assets/icons/icon-48.png",
  "/assets/icons/icon-64.png",
  "/assets/icons/icon-144.png",
  "/assets/icons/icon-192.png",
  "/assets/icons/icon-512.png",
  "/assets/icons/icon-maskable-192.png",
  "/assets/icons/icon-maskable-512.png",
  "/assets/icons/icon-monochrome-512.png",
  "/assets/icons/apple-touch-icon.png",
  "/assets/projects/attnscope.svg",
  "/assets/projects/ciphernote.svg",
  "/assets/projects/helios.svg",
  "/assets/projects/ledgerline.svg",
  "/assets/projects/packet-lab.svg",
  "/assets/projects/placeholder.svg",
  "/assets/projects/proof-of-thought.svg",
  "/assets/projects/tempo.svg",
  "/assets/projects/luntyping.svg",
  "/assets/projects/lunkanban.svg",
  "/assets/projects/lunscan.svg",
  "/assets/projects/snake.svg",
  "/assets/projects/verdant.svg",
  "/assets/posts/css-scales.svg",
  "/assets/posts/placeholder.svg",
  "/assets/posts/proof-of-thought.svg",
  "/assets/posts/ring-buffer.svg",
  "/assets/posts/threat-modeling.svg",
  "/assets/posts/transformers-forget.svg",
  "/assets/books/building-secure-systems.svg",
  "/assets/books/placeholder.svg",
  "/assets/books/proof-before-prompts.svg",
  "/assets/books/schedulers-notebook.svg",
  "/assets/books/small-web-sharp-edges.svg",
  "/assets/wallpapers/windows-11-dark.svg",
  "/assets/wallpapers/windows-11-light.svg",
  // Luntyping (self-contained app served from /typing/)
  "/typing/",
  "/typing/index.html",
  "/typing/trainer.html",
  "/typing/lessons.html",
  "/typing/custom.html",
  "/typing/progress.html",
  "/typing/style.css",
  "/typing/shared.js",
  "/typing/home.js",
  "/typing/trainer.js",
  "/typing/lessons.js",
  "/typing/custom.js",
  "/typing/progress.js",
  "/typing/manifest.webmanifest",
  "/typing/icons/icon-192.png",
  "/typing/icons/icon-512.png",
  "/typing/icons/apple-touch-icon.png",
  "/typing/icons/maskable-512.png",
  // Lunkanban (self-contained app served from /kanban/)
  "/kanban/",
  "/kanban/index.html",
  "/kanban/app.js",
  "/kanban/styles.css",
  "/kanban/manifest.json",
  "/kanban/icons/icon-192.png",
  "/kanban/icons/icon-512.png",
  "/kanban/icons/icon-maskable-512.png",
  "/kanban/icons/apple-touch-icon.png",
  // LunScan (self-contained app served from /lunscan/)
  "/lunscan/",
  "/lunscan/index.html",
  "/lunscan/style.css",
  "/lunscan/manifest.json",
  "/lunscan/icons/icon.svg",
  "/lunscan/js/app.js",
  "/lunscan/js/soundEngine.js",
  "/lunscan/js/converters/dataConverter.js",
  "/lunscan/js/converters/imageConverter.js",
  "/lunscan/js/converters/docConverter.js",
  // Nokia 3310 Snake (served from /snake/)
  "/snake/",
  "/snake/index.html",
  "/snake/style.css",
  "/snake/script.js",
  `${FIREBASE_SDK}/firebase-app.js`,
  `${FIREBASE_SDK}/firebase-auth.js`,
  `${FIREBASE_SDK}/firebase-firestore.js`,
  `${FIREBASE_SDK}/firebase-storage.js`,
  ...CDN_MODULES,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      await Promise.allSettled([
        ...CORE_ASSETS.map(async (url) => {
          try {
            const request = new Request(url, { cache: "reload" });
            const response = await fetch(request);
            if (response.ok) await cache.put(request, response);
          } catch (error) {
            console.warn("[sw] Could not precache", url, error);
          }
        }),
        precacheFonts(cache),
      ]);
      // Activate immediately: js/pwa.js reloads controlled pages once the new
      // worker claims them, so updates never wait for a manual hard refresh.
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) => key.startsWith(`${CACHE_PREFIX}-`) && !CURRENT_CACHES.has(key),
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (!/^https?:$/.test(url.protocol)) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(request));
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (isFirebaseSdk(url) || isGoogleFont(url) || isContentCdn(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Firestore, Auth, Storage and every other API call stay online-only.
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Refresh the shell once a day for installed apps that grant the permission.
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "refresh-shell") event.waitUntil(refreshShell());
});

// Push support is wired up for later; the app has no sender yet.
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch {
    payload = { body: event.data?.text() || "" };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "luncity Ainea", {
      body: payload.body || "There is something new on the site.",
      icon: "/assets/icons/icon-192.png",
      badge: "/assets/icons/icon-monochrome-512.png",
      data: { url: payload.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existing = windows.find((client) =>
        client.url.startsWith(self.location.origin),
      );
      if (existing) {
        await existing.focus();
        await existing.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});

/* -------------------------------------------------------------------------- */
/* Strategies                                                                 */
/* -------------------------------------------------------------------------- */

async function handleNavigation(request) {
  if (self.navigator.onLine === false) return offlineFallback(request);

  try {
    const response = await fetchWithTimeout(request, 6000);
    if (response && response.ok && response.type === "basic") {
      const cache = await caches.open(PAGES);
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return offlineFallback(request);
  }
}

async function offlineFallback(request) {
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;

  return (
    (await caches.match("/offline.html")) ||
    (await caches.match("/index.html")) ||
    new Response("You are offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}

async function staleWhileRevalidate(request) {
  // Look in this version's precache first. It was filled with `cache: reload`,
  // so it always holds the files that shipped with this worker. Falling back to
  // a plain caches.match() would let an older version's runtime copy win and
  // serve the previous UI after a deploy.
  const cached =
    (await caches.match(request, { cacheName: PRECACHE })) ||
    (await caches.match(request, { cacheName: PAGES })) ||
    (await caches.match(request, { cacheName: RUNTIME }));
  const network = fetch(request, {
    cache: request.destination === "image" ? "default" : "no-cache",
  })
    .then(async (response) => {
      if (response && response.ok) {
        const cache = await caches.open(RUNTIME);
        await cache.put(request, response.clone()).catch(() => {});
        trimCache(RUNTIME, 120);
      }
      return response;
    })
    .catch(() => null);

  return cached || (await network) || Response.error();
}

async function cacheFirst(request) {
  const cached =
    (await caches.match(request, { cacheName: PRECACHE })) ||
    (await caches.match(request, { cacheName: RUNTIME }));
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(RUNTIME);
      await cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch {
    return Response.error();
  }
}

async function refreshShell() {
  const cache = await caches.open(PRECACHE);
  await Promise.allSettled(
    CORE_ASSETS.map(async (url) => {
      try {
        const request = new Request(url, { cache: "reload" });
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response);
      } catch {
        /* stay with the existing copy */
      }
    }),
  );
}

async function precacheFonts(cache) {
  try {
    const response = await fetch(FONT_CSS, {
      mode: "cors",
      credentials: "omit",
      cache: "reload",
    });
    if (!response.ok) return;
    await cache.put(FONT_CSS, response.clone());

    const css = await response.text();
    const urls = [...css.matchAll(/url\((https:\/\/[^)]+)\)/g)].map(
      (match) => match[1],
    );
    await Promise.allSettled(
      urls.map(async (url) => {
        const font = await fetch(url, {
          mode: "cors",
          credentials: "omit",
          cache: "reload",
        });
        if (font.ok) await cache.put(url, font);
      }),
    );
  } catch {
    /* Fonts are a nicety; never fail the install over them. */
  }
}

function fetchWithTimeout(request, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(request, { signal: controller.signal }).finally(() =>
    clearTimeout(timer),
  );
}

function isFirebaseSdk(url) {
  return (
    url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")
  );
}

function isGoogleFont(url) {
  return (
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  );
}

function isContentCdn(url) {
  return (
    url.hostname === "cdn.jsdelivr.net" ||
    url.hostname === "cdnjs.cloudflare.com" ||
    url.hostname === "unpkg.com"
  );
}

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  await Promise.all(
    keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key)),
  );
}
