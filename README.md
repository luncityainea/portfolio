# luncity Ainea — Portfolio & Studio

A fast, dependency-free personal site for a computer scientist, plus a private
CMS for projects, essays and books. Everything is hand-written HTML, CSS and
ES modules, hosted on Firebase.

- **Public site** — a Windows 11 inspired desktop shell with draggable app
  windows, a centred taskbar, Start menu and search. About, projects, essays,
  books, résumé, contact, terminal and installable web apps (Luntyping,
  Lunkanban, LunScan, Snake) all open as windows.
- **Classic pages** — `blog.html`, `blog-post.html` and `books.html` remain as
  direct, shareable and no-JavaScript fallbacks for the same content.
- **Studio (`/admin/`)** — Firebase Auth protected dashboard, project CRUD with
  image uploads, a Markdown editor with live preview and local draft backup,
  and book CRUD with dynamic retailer rows.
- **No build step** — the browser loads the modules directly. Firebase, `marked`
  and `highlight.js` come from CDNs via dynamic imports.

---

## Stack

| Layer      | Choice                                                            |
| ---------- | ----------------------------------------------------------------- |
| Markup     | HTML5, shared header/footer per page                              |
| Styles     | CSS custom properties, grid, flexbox, dark/light themes           |
| Desktop    | Framework-free window manager, Fluent glass, SVG wallpapers       |
| Behaviour  | Vanilla JavaScript ES modules                                     |
| Markdown   | `marked` + `highlight.js` + `DOMPurify` (CDN)                     |
| Backend    | Firebase Hosting, Firestore, Auth, Storage                        |
| Security   | `firestore.rules` + `storage.rules` (public read / admin write)   |
| App        | Installable PWA: manifest, offline shell, runtime caching, shortcuts |

No framework, bundler or package manager is required to run the site.

---

## Project structure

```
.
├── index.html              Windows 11 style desktop shell (also the SEO homepage)
├── books.html              Full book showcase with tag filters and detail dialogs
├── blog.html               Published essay index with tag filters
├── blog-post.html          Single essay rendered from Markdown
├── 404.html                Not-found page
├── offline.html            Offline fallback served by the service worker
├── manifest.webmanifest    Install metadata, icons, shortcuts, screenshots
├── sw.js                   Shell precache + runtime caching strategies
├── admin/
│   ├── login.html          Firebase sign-in
│   ├── index.html          Dashboard
│   ├── projects.html       Project CRUD + cover upload
│   ├── posts.html          Essay list, publish toggle, delete
│   ├── editor.html         Markdown editor with live preview
│   ├── books.html          Book CRUD + retailer rows + cover upload
│   └── timeline.html       About-section experience & education editor
├── css/
│   ├── styles.css          Public design system, themes, components
│   ├── desktop.css         Desktop shell, windows, taskbar, app views, motion
│   └── admin.css           Studio UI (reuses the tokens from styles.css)
├── js/
│   ├── firebase-config.js  ← put your Firebase keys here
│   ├── firebase.js         Lazy SDK bootstrap (dynamic CDN imports)
│   ├── api.js              Data access: public reads + admin CRUD
│   ├── data/sample.js      Demo projects, posts, books, timeline
│   ├── markdown.js         Markdown → sanitised HTML, code copy buttons
│   ├── site.js             Site metadata, categories, navigation
│   ├── utils.js            Formatting, slugging, dates, tags
│   ├── ui.js               Theme, nav, contact form
│   ├── main.js             Classic homepage controller
│   ├── projects.js         Project grid + filters
│   ├── books.js            Book showcase + detail dialog
│   ├── blog.js             Blog index / post rendering
│   ├── timeline.js         About timeline renderer
│   ├── pwa.js              Service worker, install prompt, update & offline UI
│   ├── desktop/
│   │   ├── main.js         Boots the shell: icons, taskbar, Start, search, URLs
│   │   ├── window-manager.js  Open/close/focus/drag/resize/maximize/minimize
│   │   ├── data.js         Profile, skills, live data + bundled fallback
│   │   ├── icons.js        Inline SVG glyph set
│   │   └── apps/
│   │       ├── about.js    About Me
│   │       ├── explorer.js Projects file explorer
│   │       ├── vscode.js   VS Code style project reader
│   │       ├── blog.js     Essay index + reader
│   │       ├── books.js    Book shelf + detail view
│   │       ├── terminal.js Interactive shell
│   │       ├── resume.js   Résumé viewer
│   │       ├── contact.js  Contact card
│   │       ├── typing.js   Luntyping trainer (embeds /typing/)
│   │       ├── kanban.js   Lunkanban board (embeds /kanban/)
│   │       ├── scan.js     LunScan file converter (embeds /lunscan/)
│   │       ├── snake.js    Nokia 3310 Snake (embeds /snake/)
│   │       └── shared.js   Toasts, tags, URLs, empty states
│   └── admin/
│       ├── auth.js         requireAdmin, sign-in, password reset
│       ├── ui.js           Shell, setup notices, toasts, confirm dialogs
│       ├── media.js        Cover upload field
│       ├── login.js        Login page controller
│       ├── dashboard.js    Overview controller
│       ├── projects.js     Projects page controller
│       ├── posts.js        Posts page controller
│       ├── editor.js       Markdown editor controller
│       ├── books.js        Books page controller
│       └── timeline.js     Timeline page controller
├── assets/                 SVG covers, app icons, PWA screenshots, iOS splashes
├── typing/                 Luntyping PWA served at /typing/ (own JS, CSS and SW)
│   ├── index.html          Home / summary
│   ├── trainer.html        LT-80 timed, word-count and lesson drills
│   ├── lessons.html        23 punch-card lessons across five stages
│   ├── custom.html         Custom text practice
│   ├── progress.html       Test history and certificate
│   ├── shared.js           Curriculum, local store, sound engine, SW setup
│   └── icons/              PWA icons for the trainer
├── kanban/                 Lunkanban PWA served at /kanban/ (own JS, CSS and SW)
│   ├── index.html          Board, toolbar, dialogs and install prompt
│   ├── app.js              Cards, swimlanes, filters, analytics and storage
│   ├── styles.css          Corkboard / sticky-note theme
│   ├── manifest.json       Installable PWA manifest
│   ├── sw.js               Offline app shell (scoped to /kanban/)
│   └── icons/              PWA icons for the board
├── lunscan/                LunScan PWA served at /lunscan/
│   ├── index.html          Scanner-printer converter UI
│   ├── js/                 App + file converters + sound engine
│   ├── style.css           Hardware-style UI
│   ├── manifest.json       Installable PWA manifest
│   └── sw.js               Offline app shell (scoped to /lunscan/)
├── snake/                  Nokia 3310 Snake served at /snake/
│   ├── index.html          Phone/game shell
│   ├── script.js           Game logic
│   └── style.css           Nokia 3310 styling
├── firestore.rules         Firestore security rules
├── storage.rules           Storage security rules
├── firestore.indexes.json  Composite index for posts
├── firebase.json           Hosting + rules deployment config
└── README.md
```

---

## Run locally

Because the site uses root-relative paths (`/css/…`, `/js/…`, `/assets/…`),
serve it over HTTP rather than opening `file://`.

```bash
# Any static server works. Python is always available:
python3 -m http.server 4173
# → http://127.0.0.1:4173
```

Without a Firebase config the public site runs in **demo mode** using the
sample content in `js/data/sample.js`. The admin pages also load, show a
"backend not connected" notice, and disable every write action. This repository
is already connected, so it runs against Firestore instead.

With the Firebase CLI you can preview the real hosting config:

```bash
firebase serve --only hosting
```

---

## Desktop shell

`index.html` boots a Windows 11 inspired desktop instead of a scrolling page.
The wallpaper, glass surfaces, window chrome, taskbar and app views all live in
`css/desktop.css`; behaviour is split into small ES modules under
`js/desktop/`.

- **Desktop icons** — About Me, Projects, VS Code, Writing, Books, Luntyping,
  Lunkanban, LunScan, Snake, Terminal, Resume.pdf, GitHub and LinkedIn. Click an
  icon (or tap it on touch) to open.
- **Windows** — Projects and VS Code open on first load. Every app opens in a
  draggable, resizable window with working Minimize, Maximize/Restore, Close and
  focus ordering. Windows are remembered only for the current session.
- **Taskbar** — Start, a live search field, pinned/running app buttons with
  indicators, the theme toggle, Quick Settings (Wi-Fi, Bluetooth, airplane,
  battery saver, night light, brightness, volume) and a live clock.
- **Start menu** — pinned apps, recommended projects/essays, a fuzzy search and
  the profile bar with **Contact Me**.
- **Search** — taskbar search and Start search cover apps, projects, skills,
  essays and books. `Ctrl/Cmd + K` focuses search; `Esc` closes panels.
- **Apps** — File Explorer groups projects (All, Web, Systems/AI, Open Source)
  with cards and detail views; VS Code shows the selected project as editable
  files; Writing has a reader with reading time and article navigation;
  **Luntyping** (`/typing/`), **Lunkanban** (`/kanban/`), **LunScan**
  (`/lunscan/`) and **Snake** (`/snake/`) each open in a window with Reload and
  Full screen actions; the Terminal accepts `help`, `about`, `projects`, `blog`,
  `skills`, `contact`, `typing`, `kanban`, `scan`, `snake`, `clear`, plus
  `open <project-name>`.
- **Theme** — the tray button and Quick Settings switch dark/light and persist
  under `localStorage["portfolio-theme"]`. Quick Settings persist separately
  under `portfolio-quick-settings`.

### Shareable URLs

Window state is mirrored into the query string, so links can deep-link into an
app:

| URL | Opens |
| --- | --- |
| `/?app=projects&project=helios` | Projects with the Helios detail view |
| `/?app=code&project=helios` | VS Code on Helios |
| `/?app=blog&post=<slug>` | The essay reader |
| `/?app=books&book=<slug>` | Book detail |
| `/?app=typing` | Luntyping home |
| `/?app=typing&page=trainer.html` | The typing trainer console |
| `/?app=kanban` | Lunkanban board |
| `/?app=scan` | LunScan file converter |
| `/?app=snake` | Nokia 3310 Snake |
| `/?app=about`, `/?app=contact`, `/?app=terminal`, `/?app=resume` | The other apps |

Hash aliases are also accepted: `#work`, `#projects`, `#about`, `#contact`,
`#writing`, `#blog`, `#books`, `#terminal`, `#typing`, `#kanban`, `#scan`, `#snake`. The shell uses `history.pushState`,
so Back/Forward move between open apps, and a reload restores the same window.

### Mobile

Below 768px the desktop switches to a touch layout: the icons are hidden, the
taskbar stays reachable, and exactly one app is shown full-screen at a time.
The VS Code explorer becomes a toggleable overlay, and all panels fit the
viewport without horizontal scrolling.

### Content and data

The shell paints immediately from `js/data/sample.js`, then replaces it with
Firestore data through the same `getProjects`, `getPublishedPosts`, `getBooks`
and `getTimeline` calls used by the classic pages. Firebase, Markdown parsing
and the PWA are unchanged. If a collection is empty, the bundled portfolio
content fills the app and is labelled **demo data** where the UI supports it,
so a fresh deployment never looks broken.

### Luntyping

The precision typing trainer lives in `typing/` and is deployed by this site's
Firebase Hosting config at `https://luncity.web.app/typing/`. It is a
self-contained multipage PWA — its own `manifest.webmanifest` and service worker
are scoped to `/typing/`, and lesson/test progress stays in the browser under
`localStorage["luntyping_"]`. No Firebase credentials are needed to use it.

It is wired into the portfolio in two places:

- **As an app** — `js/desktop/apps/typing.js` embeds `/typing/` in a desktop
  window; it is pinned to the taskbar, on the desktop, in Start, in search and
  in the terminal (`typing`).
- **As a project** — the `luntyping` entry in `sampleProjects` gives it a card in
  the Projects grid, a detail view in Explorer/VS Code and a cover in
  `assets/projects/luntyping.svg`. `seedSampleContent()` also imports it into an
  empty Firestore database. If your Firestore `projects` collection already has
  documents, add the entry once from `/admin/projects.html` (or re-import the
  sample content) so it appears for signed-in visitors too.

### Lunkanban

The corkboard Kanban board lives in `kanban/` and is served at `/kanban/` (also
deployed as its own Firebase site at `https://lunkanban.web.app`). It is a
self-contained PWA with local `lunkanban_*` storage, swimlanes, filters, flow
analytics and JSON import/export. In the portfolio it opens as the `Lunkanban`
desktop app and is listed as a project with live URL `https://lunkanban.web.app`.

### LunScan

LunScan lives in `lunscan/` and is served at `/lunscan/` (also deployed as its
own Firebase site at `https://lunscan-app.web.app`). It converts files locally
in the browser (no uploads) with a skeuomorphic scanner/printer UI. In the
portfolio it opens as the `LunScan` desktop app and is listed as a project with
live URL `https://lunscan-app.web.app`.

### Nokia 3310 Snake

The Snake game lives in `snake/` and is served at `/snake/` (also deployed as
`https://nokia3310-snake.web.app`). In the portfolio it opens as the `Snake`
desktop app and is listed as a project.

### Customising the desktop

| Task | Where |
| --- | --- |
| Change wallpaper | Replace `assets/wallpapers/windows-11-{dark,light}.svg` |
| Reorder desktop icons | `DESKTOP_ICONS` in `js/desktop/main.js` |
| Change pinned/Start apps | `PINNED` and `START_PINNED` in `js/desktop/main.js` |
| Tune window sizes | each app's `defaultSize` / `minSize` |
| Change glass, radii, shadows | tokens at the top of `css/desktop.css` |
| Change the terminal | `js/desktop/apps/terminal.js` |

---

## Firebase

The site is wired to the **`luncity`** Firebase project:

| Piece | Where it lives |
| --- | --- |
| Web config (not a secret) | `js/firebase-config.js` |
| Project alias | `.firebaserc` → `luncity` |
| Firestore database | `(default)`, `africa-south1` |
| Security rules + index | `firestore.rules`, `firestore.indexes.json` |
| Hosting | https://luncity.web.app |
| Continuous deployment | `.github/workflows/firebase-hosting-*.yml` |

Every push to `main` deploys Hosting with
`FirebaseExtended/action-hosting-deploy`, authenticating with the
`FIREBASE_SERVICE_ACCOUNT_LUNCITY` repository secret. Pull requests get a
temporary preview channel instead of touching the live site.

### Signing in to the studio

Authentication is enabled with **Email/Password**, and the administrator
account `luncityainea@gmail.com` already exists. Set its password from the
reset email, or use **Forgot password?** on
<https://luncity.web.app/admin/login.html>.

The admin allowlist is set to `luncityainea@gmail.com` in
`js/firebase-config.js`, `firestore.rules` and `storage.rules`.

### Still needs the Firebase console

1. **Google sign-in** (optional) — enabling it provisions an OAuth client,
   which has no public API.
2. **Storage** — Cloud Storage requires the **Blaze** plan. Until then,
   uploading images from the studio is disabled, but image URLs work fine.

### Rebuilding this setup for another project

1. Create a project (`firebase projects:create <id>`) and a Web app, then copy
   the SDK config into `js/firebase-config.js`.
2. Point `.firebaserc` at the new project id.
3. Create Firestore in a region close to you and deploy the rules and index:

   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```

4. Deploy the site:

   ```bash
   firebase deploy --only hosting
   ```

5. For CI, update `projectId` in both workflows, create a service account with
   **Firebase Hosting Admin**, download its JSON key, and save it as
   `FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>` under
   GitHub → Settings → Secrets and variables → Actions.

`firebase.json` publishes the repository root, ignores dotfiles and the rules
files, and adds long-lived caching for images, PDFs and fonts.

---

## Seed sample content (optional)

1. Sign in at `/admin/login.html` (see above for the account).
2. On the dashboard choose **Import sample content**.

This writes the demo projects, essays and books into Firestore with fixed IDs,
so re-running it overwrites the same documents. It requires an authenticated
admin because the rules allow writes only for the allowlist.

To start from a clean slate instead, skip seeding and create content from the
studio.

---

## Data model

### `projects/{id}`

| Field         | Type      | Notes                                         |
| ------------- | --------- | --------------------------------------------- |
| `title`       | string    | Required                                      |
| `slug`        | string    | Unique, used for lookups                      |
| `summary`     | string    | One line for the cards                        |
| `description` | string    | Longer text for the detail view               |
| `category`    | string    | One of `js/site.js` → `categories`            |
| `tech`        | string[]  | Stack chips                                   |
| `liveUrl`     | string    | Optional                                      |
| `repoUrl`     | string    | Optional                                      |
| `coverImage`  | string    | Storage download URL or absolute image URL    |
| `featured`    | boolean   | Leads the work grid                           |
| `order`       | number    | Lower first; ties fall back to title          |
| `createdAt`   | timestamp | Server timestamp                              |
| `updatedAt`   | timestamp | Server timestamp                              |

### `posts/{id}`

| Field         | Type      | Notes                                           |
| ------------- | --------- | ----------------------------------------------- |
| `title`       | string    | Required                                        |
| `slug`        | string    | Unique; used by `/blog-post.html?slug=…`        |
| `summary`     | string    | Card / SEO description (auto-derived if empty)  |
| `content`     | string    | Markdown                                        |
| `tags`        | string[]  | Filter chips                                    |
| `coverImage`  | string    | Optional                                        |
| `published`   | boolean   | Public reads are limited to `true`              |
| `publishedAt` | timestamp | Set on first publish, cleared on unpublish      |
| `createdAt`   | timestamp | Server timestamp                                |
| `updatedAt`   | timestamp | Server timestamp                                |
| `author`      | string    | Defaults to the site owner                      |

Public post queries filter on `published == true` and order by `publishedAt`
descending, so `firestore.indexes.json` ships the required composite index.

### `books/{id}`

| Field             | Type      | Notes                                          |
| ----------------- | --------- | ---------------------------------------------- |
| `title`           | string    | Required                                       |
| `slug`            | string    | Unique                                         |
| `author`          | string    | Defaults to the site owner                     |
| `coverImageUrl`   | string    | Storage download URL or absolute image URL     |
| `shortDescription`| string    | Card text                                      |
| `longDescription` | string    | Markdown shown in the public detail dialog     |
| `publishedDate`   | string    | `YYYY-MM-DD`; used for sorting                 |
| `tags`            | string[]  | Filter chips                                   |
| `retailers`       | array     | `[{ name: "Amazon", url: "https://…" }]`       |
| `featured`        | boolean   | Shown on the homepage                          |
| `order`           | number    | Sort fallback                                  |
| `createdAt`       | timestamp | Server timestamp                               |
| `updatedAt`       | timestamp | Server timestamp                               |

The API normalises the legacy `coverImage` field on books to
`coverImageUrl`, but new writes should use `coverImageUrl`.

### `content/timeline`

A single document holding the ordered About timeline. Public reads are open;
only admins can write it. Until the document exists the homepage keeps the
built-in markup in `index.html`, and the studio offers **Import current
timeline** once to copy those four entries in.

| Field       | Type      | Notes                                              |
| ----------- | --------- | -------------------------------------------------- |
| `entries`   | array     | Ordered top to bottom                              |
| `updatedAt` | timestamp | Server timestamp                                   |

Each entry has `date`, `role`, `organisation`, `description` and `location`.
Dates are free text, so `2023 — present` is valid.

---

## Hardening admin access

The email allowlist is intentionally simple. To remove emails from the rules
altogether:

1. Give the account the custom claim `admin: true` with the Admin SDK:

```js
// Node script using firebase-admin, run once
const admin = require("firebase-admin");
admin.initializeApp({ credential: admin.credential.applicationDefault() });

const user = await admin.auth().getUserByEmail("luncityainea@gmail.com");
await admin.auth().setCustomUserClaims(user.uid, { admin: true });
```

2. Sign out and back in so the client receives a fresh ID token.
3. Optionally replace the email lists in both rules files with a UID check:

```js
function isAdmin() {
  return request.auth != null
    && request.auth.token.admin == true;
}
```

The client already treats a `admin: true` claim as sufficient in
`js/admin/auth.js`, so no frontend change is needed.

**Never** allow public writes. If you fork this and add a new collection, add a
rule for it and keep the default `allow read, write: if false;` catch-all.

---

## Customising the identity

The site ships with the identity **luncity Ainea** (**Ainea James Alung'au**,
`luncityainea@gmail.com`). The biography, Nairobi location and all demo
projects, essays and books are still fictional sample copy — replace them with
your real details. The About timeline is already editable from the studio at
`/admin/timeline.html`.

The site is live at `https://luncity.web.app` (Firebase project `luncity`),
and GitHub (`github.com/luncityainea`) and LinkedIn
(`linkedin.com/in/luncity-ainea-326a62344`) point at the real profiles. If you
move to a custom domain, update `js/site.js`, the public HTML metadata and the
JSON-LD block in `index.html`.

To make it yours, search for `luncity` and update:

- `js/site.js` — name, email, location, social URLs, categories.
- `index.html`, `books.html`, `blog.html`, `blog-post.html`, `404.html` — copy,
  metadata, JSON-LD and social links.
- `js/data/sample.js` — demo projects, essays, books and timeline entries.
- `assets/` — `favicon.svg`, `og-cover.svg`, project/post/book covers, and
  `resume.pdf` (replace the placeholder PDF).
- `js/firebase-config.js` — `ADMIN_EMAILS`.
- `firestore.rules` + `storage.rules` — the same allowlist.
- `admin/*.html` — brand mark and titles (the shell is generated, but the
  files are plain HTML and safe to edit).

Theme colours live in `css/styles.css` under `:root` (dark) and
`[data-theme="light"]`. The theme is stored in `localStorage` under
`portfolio-theme`.

---

## Common tasks

| Task                         | Where                                              |
| ---------------------------- | -------------------------------------------------- |
| Add/edit a project           | `/admin/projects.html`                             |
| Write or publish an essay    | `/admin/editor.html`                               |
| Add a book + retailer links  | `/admin/books.html`                                |
| Edit the About timeline      | `/admin/timeline.html`                             |
| Refresh the offline cache    | Bump `CACHE_VERSION` in `sw.js` and redeploy       |
| Toggle an essay live/draft   | `/admin/posts.html` → eye button                   |
| Import the demo content      | `/admin/` → Import sample content                  |
| Change categories            | `js/site.js` → `categories` and the datalist in `admin/projects.html` |
| Change colours / fonts       | `css/styles.css` tokens                            |
| Change desktop wallpaper     | `assets/wallpapers/windows-11-{dark,light}.svg`    |
| Change desktop icons/apps    | `js/desktop/main.js` + `css/desktop.css`           |
| Change hero / About prose    | `index.html` (the timeline has its own page)       |
| Change the résumé            | Replace `assets/resume.pdf`                        |

### Keyboard shortcuts in the editor

| Shortcut          | Action        |
| ----------------- | ------------- |
| `Ctrl/Cmd + S`    | Save draft    |
| `Ctrl/Cmd + Enter`| Publish       |

The editor also keeps a snapshot in `localStorage` while you type and offers to
restore it after a reload or crash.

---

## Progressive web app

The site installs as a standalone app on desktop, Android and iOS, and keeps
working when the network drops.

| File | Role |
| --- | --- |
| `manifest.webmanifest` | Name, icons, screenshots, shortcuts, standalone display |
| `sw.js` | Precache, navigation fallback, runtime caching, update lifecycle |
| `js/pwa.js` | Registers the worker, install prompt, update reload, offline banner |
| `offline.html` | Shown for a page that was never visited while online |

Caching rules:

- **App shell** — precached on install: the desktop shell, classic public pages,
  studio pages, CSS, ES modules, icons, sample covers, wallpapers, the résumé,
  the Firebase SDK and the Markdown / highlighting / sanitiser modules used by
  essays.
- **Navigations** — network first with a six-second timeout; successful pages
  are cached, and anything unavailable falls back to the saved copy or
  `offline.html`.
- **Static assets & images** — stale-while-revalidate, so the cached copy paints
  immediately and updates in the background. HTML, JS and CSS are served with
  `Cache-Control: no-cache` and precached with `cache: "reload"`, so a deploy
  can never be assembled from stale HTTP-cache entries.
- **Google Fonts & the Firebase CDN** — cache first.
- **Firestore, Auth and Storage APIs** — never cached by the service worker.
  Firestore content is kept in IndexedDB by the SDK (`persistentLocalCache`), so
  the content you have already seen is available offline.

The studio is part of the same app. Its shell works offline, but saving changes
still needs a connection.

Updates apply themselves. The new worker calls `skipWaiting()` and claims open
pages; `js/pwa.js` listens for `controllerchange` and reloads once so the HTML,
CSS and JS always match. It also checks for a new `sw.js` on focus, when the tab
becomes visible and every five minutes. Visitors should never need a hard
refresh — the only exception is the one-time upgrade from a pre-auto-update
service worker.

### After changing the site

Bump `CACHE_VERSION` at the top of `sw.js` whenever you change precached files,
then deploy. The browser revalidates `sw.js` on every visit (Hosting sends it
with `Cache-Control: no-store`), installs the new worker immediately, and the
open page reloads itself onto the fresh shell.

### Checking it

Open Chrome DevTools → **Application**:

- **Manifest** should show no errors, 192/512 icons, a maskable icon and two
  screenshots.
- **Service Workers** should list `sw.js` as activated.
- Tick **Offline** and reload: the desktop shell, projects, books, writing and
  the studio shell should still render. Deep links such as
  `/?app=blog&post=<slug>` also reopen from the cached shell.
- Click the install icon in the header (or the browser's install control) to
  launch it as a standalone window.

iOS uses `apple-touch-icon` and the launch screens in `assets/splash/`; the
install hint explains **Share → Add to Home Screen**.

Push and periodic sync handlers are present in `sw.js`, but no notification
sender or backend is configured yet.

---

## Deployment commands

```bash
# Everything (hosting + rules + indexes)
firebase deploy

# Hosting only
firebase deploy --only hosting

# Security rules and indexes only
firebase deploy --only firestore:rules,firestore:indexes,storage

# Local hosting preview
firebase serve --only hosting

# Emulators (optional)
firebase emulators:start
```

CI deploys Hosting on every push to `main`; rules and indexes are still
deployed manually with the command above.

---

## Troubleshooting

**The site shows sample content / the admin says "Backend not connected".**
`js/firebase-config.js` still has `REPLACE_WITH_…` values (or `projectId` is
missing). Paste the real web config and hard-reload.

**"The query requires an index" when opening the blog.**
Deploy `firestore.indexes.json`:

```bash
firebase deploy --only firestore:indexes
```

The first build can take a minute. The console error also contains a direct
"create index" link.

**Sign-in succeeds but the page redirects to `?error=unauthorized`.**
The signed-in email is not on the allowlist. Make sure the address matches
exactly in `js/firebase-config.js` **and** in both rules files, then redeploy
the rules. Google accounts must be added the same way.

**Google sign-in popup fails with `auth/unauthorized-domain`.**
Add your hosting domain (for example `your-project.web.app` and any custom
domain) under **Authentication → Settings → Authorized domains**.

**Cover uploads fail with `storage/unauthorized`.**
Deploy `storage.rules`. Confirm you are signed in as an allowlisted admin and
that the file is an image under 8 MB. Storage also needs the default bucket to
exist (**Storage → Get started**).

**Images load on the site but not in the admin preview.**
Some hosts block hot-linking; upload through the studio instead of pasting an
external URL, or use a URL that allows cross-origin reads.

**`/admin/` returns the public 404 page.**
Make sure the `admin/` folder was deployed (it is not ignored) and that you are
using a server that resolves directory indexes. `firebase serve` and Firebase
Hosting do this automatically.

**The blog post page is slow on first load.**
`marked`, `highlight.js` and `DOMPurify` are fetched from CDNs. The page renders
a fallback if they are unavailable; a warm cache makes later loads instant. The
desktop reader shows the local fallback after 1.5 seconds instead of waiting on
a slow CDN.

**The desktop is blank or an app never opens.**
Check the browser console for a failed ES module. The shell requires HTTP(S)
(root-relative imports do not work over `file://`) and a browser with ES modules.
To start fresh, unregister the service worker and clear site data, then reload.

**A window cannot be dragged on a phone.**
That is intentional: below 768px windows are full-screen and one app at a time.
Use the taskbar to switch apps and the window's Back/Close controls to leave.

**The installed app still shows an old version.**
Bump `CACHE_VERSION` in `sw.js`, redeploy, then use the **Reload** banner or
DevTools → Application → Service Workers → **Update**. Hard-reload the page if
the banner was dismissed.

**The install button does nothing, or the app is not installable.**
The site must be served over HTTPS (or `localhost`), and Chrome requires a
manifest with 192/512 icons, a service worker and a start URL in scope. Check
DevTools → Application → Manifest for the exact error. On iOS use
**Share → Add to Home Screen**; Firefox uses its menu.

---

## Notes

- The `assets/resume.pdf` file is a placeholder — replace it with a real PDF.
- Sample covers are SVGs generated for the demo; replace them with your own
  images and upload through the studio.
- The contact form opens the visitor's email client. Nothing is stored; there is
  no server-side form handler to maintain.
- This project intentionally has no build step, no framework and no npm
  dependencies. Keep it that way unless you have a concrete reason not to.
