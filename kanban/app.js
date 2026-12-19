'use strict';
/* Lunkanban — skeuomorphic corkboard Kanban. Vanilla JS, localStorage persistence. */
const STORAGE_KEY = 'lunkanban_state_v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = (p = 'id') => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = (v) => JSON.parse(JSON.stringify(v));
const DAY = 86400000;

function ts(daysAgo, hour = 10, min = 15) {
  const d = new Date(Date.now() - daysAgo * DAY);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
function fmtDay(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function parseLocalDate(s) {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
function dateKey(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}
function safeHref(url) {
  const u = String(url || '').trim();
  if (!u || /^javascript:/i.test(u) || /^data:/i.test(u)) return '#';
  if (/^(https?:\/\/|mailto:|\/|\.\/|\.\.\/|#)/i.test(u)) return u;
  return 'https://' + u;
}

const LABEL_STYLES = {
  Bug: ['#fecaca', '#991b1b'], Feature: ['#e3d7b0', '#6b4423'], Urgent: ['#fed7aa', '#9a3412'],
  Design: ['#f0dcc0', '#7a3e12'], Research: ['#d7bd8a', '#5d4a13'], Docs: ['#e5e7eb', '#374151'],
  Backend: ['#d7bd8a', '#4a2e18'], Frontend: ['#fbcfe8', '#831843'], Ops: ['#fde68a', '#92400e']
};
const FALLBACK_LABEL_COLORS = [['#fef08a', '#713f12'], ['#d7bd8a', '#5d4a13'], ['#bbf7d0', '#14532d'], ['#fbcfe8', '#831843'], ['#e8c95c', '#5d4a13']];
function labelStyle(label) {
  if (LABEL_STYLES[label]) return LABEL_STYLES[label];
  let h = 0;
  for (const ch of String(label)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_LABEL_COLORS[h % FALLBACK_LABEL_COLORS.length];
}
const CFD_COLORS = ['#8a6a48', '#ffb000', '#f59e0b', '#c9a227', '#8fa35c', '#c47a3a', '#a97c50', '#e8c95c'];

/* ---------------- Seed ---------------- */
function seedState() {
  const columns = [
    { id: 'col-backlog', title: 'Backlog', wipLimit: 0, policy: 'Ticket has a named owner, a clear problem statement, and a rough size before refinement.', isProgress: false, isDone: false },
    { id: 'col-todo', title: 'To Do', wipLimit: 0, policy: 'Ready: acceptance criteria written, subtasks broken down, dependencies clear.', isProgress: false, isDone: false },
    { id: 'col-progress', title: 'In Progress', wipLimit: 3, policy: 'One owner. Work started. Raise blockers within one working day.', isProgress: true, isDone: false },
    { id: 'col-review', title: 'Review', wipLimit: 4, policy: 'Demo-able build, peer reviewed, and release notes drafted.', isProgress: false, isDone: false },
    { id: 'col-done', title: 'Done', wipLimit: 0, policy: 'Shipped to production, docs updated, verified with the requester.', isProgress: false, isDone: true }
  ];
  const soon = new Date(Date.now() + 1 * DAY);
  const soon2 = new Date(Date.now() + 4 * DAY);
  const past = new Date(Date.now() - 2 * DAY);
  const doneDue = new Date(Date.now() - 3 * DAY);
  const mk = (o) => Object.assign({
    desc: '', assignees: [], labels: [], due: '', category: '', priority: 'Medium', color: 'yellow',
    checklist: [], blocked: false, blockerReason: '', comments: [], links: [], activity: [], createdAt: ts(5), startedAt: null, completedAt: null
  }, o);
  const cards = [
    mk({
      id: 'card-seed-audit', title: 'Audit onboarding drop-off data', color: 'blue', priority: 'Low', category: 'Research',
      columnId: 'col-backlog', assignees: ['Maya Patel'], labels: ['Research'],
      desc: 'Pull funnel numbers for signup steps 1–4 and note where users stall. Share a one-page summary before we prioritise fixes.',
      checklist: [{ id: uid('sub'), text: 'Export funnel data', done: true }, { id: uid('sub'), text: 'Interview 3 recent signups', done: false }, { id: uid('sub'), text: 'Write summary doc', done: false }],
      createdAt: ts(12, 9), activity: [{ text: 'Created in Backlog', at: ts(12, 9) }],
      links: [{ id: uid('lnk'), label: 'Product analytics', url: 'https://example.com/analytics' }]
    }),
    mk({
      id: 'card-seed-empty-state', title: 'Design empty states for the board', color: 'pink', priority: 'Medium', category: 'Design',
      columnId: 'col-todo', assignees: ['Sam Chen', 'Maya Patel'], labels: ['Design', 'Feature'], due: dateKey(soon2),
      desc: 'Sketches for a brand-new board: no columns, no cards, and all-filtered-out states. Keep the corkboard charm.',
      checklist: [{ id: uid('sub'), text: 'Lo-fi sketches (3 directions)', done: true }, { id: uid('sub'), text: 'Hi-fi mock for chosen direction', done: false }, { id: uid('sub'), text: 'Handoff notes for frontend', done: false }],
      createdAt: ts(8, 11), activity: [{ text: 'Created in Backlog', at: ts(8, 11) }, { text: 'Moved Backlog → To Do', at: ts(6, 14) }],
      comments: [{ id: uid('cmt'), author: 'Maya Patel', text: 'I can pair on the all-filtered-out state — that one bites us today.', at: ts(6, 15) }]
    }),
    mk({
      id: 'card-seed-search', title: 'Fix search highlighting on long titles', color: 'blue', priority: 'High', category: 'Frontend',
      columnId: 'col-progress', assignees: ['Alex Rivera'], labels: ['Bug', 'Urgent'], due: dateKey(soon),
      desc: 'Titles over 60 chars wrap and the mark element overflows the sticky note. Reproduce in Firefox, then panel-check the fix.',
      checklist: [{ id: uid('sub'), text: 'Reproduce in Firefox + Safari', done: true }, { id: uid('sub'), text: 'Cap line-clamp on note face', done: true }, { id: uid('sub'), text: 'Panel-check at 200% zoom', done: false }, { id: uid('sub'), text: 'Add regression note to QA board', done: false }],
      createdAt: ts(6, 9, 30), startedAt: ts(3, 10), activity: [{ text: 'Created in To Do', at: ts(6, 9, 30) }, { text: 'Moved To Do → In Progress (started)', at: ts(3, 10) }],
      comments: [{ id: uid('cmt'), author: 'Alex Rivera', text: 'Found it: the <mark> inherits overflow from the title clamp. Patch incoming.', at: ts(2, 16) }],
      links: [{ id: uid('lnk'), label: 'Bug report', url: 'https://example.com/issues/482' }]
    }),
    mk({
      id: 'card-seed-auth', title: 'Migrate auth to the new IdP', color: 'pink', priority: 'High', category: 'Backend',
      columnId: 'col-progress', assignees: ['Alex Rivera', 'Priya Nair'], labels: ['Urgent', 'Backend'], due: dateKey(past),
      desc: 'Switch session tokens to the new provider behind a feature flag. Needs the SAML metadata file from Acme before staging can boot.',
      blocked: true, blockerReason: 'Waiting on Acme to send the SAML metadata file — chased twice, no reply since Tuesday.',
      checklist: [{ id: uid('sub'), text: 'Provider sandbox sign-in works', done: true }, { id: uid('sub'), text: 'Feature-flag the switch', done: true }, { id: uid('sub'), text: 'Staging smoke test with real metadata', done: false }],
      createdAt: ts(10, 9), startedAt: ts(5, 13),
      activity: [{ text: 'Created in Backlog', at: ts(10, 9) }, { text: 'Moved To Do → In Progress (started)', at: ts(5, 13) }, { text: 'Flagged BLOCKED — Waiting on Acme SAML metadata', at: ts(4, 11) }],
      comments: [{ id: uid('cmt'), author: 'Priya Nair', text: 'Escalated to the Acme account owner this morning. Flag stays red until the file lands.', at: ts(3, 9, 45) }]
    }),
    mk({
      id: 'card-seed-export', title: 'Export board to JSON backup', color: 'green', priority: 'Medium', category: 'Frontend',
      columnId: 'col-review', assignees: ['Jordan Lee'], labels: ['Feature'], due: dateKey(past),
      desc: 'Download everything (columns, cards, snapshots) as one JSON file and re-import it cleanly. Review the file shape with Sam.',
      checklist: [{ id: uid('sub'), text: 'Download produces valid JSON', done: true }, { id: uid('sub'), text: 'Round-trip import restores the board', done: true }, { id: uid('sub'), text: 'Peer review of edge cases', done: false }],
      createdAt: ts(9, 14), startedAt: ts(5, 10),
      activity: [{ text: 'Created in To Do', at: ts(9, 14) }, { text: 'Moved To Do → In Progress (started)', at: ts(5, 10) }, { text: 'Moved In Progress → Review', at: ts(1, 15) }],
      comments: [{ id: uid('cmt'), author: 'Jordan Lee', text: 'Round-trip works on a 40-card board. One nit: filename needs a date stamp.', at: ts(1, 16, 20) }]
    }),
    mk({
      id: 'card-seed-guide', title: 'Write the WIP-limit guide', color: 'green', priority: 'Low', category: 'Docs',
      columnId: 'col-done', assignees: ['Sam Chen'], labels: ['Docs', 'Feature'], due: dateKey(doneDue),
      desc: 'Short internal guide: why limits exist, how the override confirmation works, and what to do when a limit blocks you.',
      checklist: [{ id: uid('sub'), text: 'Draft outline with team', done: true }, { id: uid('sub'), text: 'Publish to the handbook', done: true }, { id: uid('sub'), text: 'Announce in standup', done: true }],
      createdAt: ts(13, 9), startedAt: ts(10, 10), completedAt: ts(2, 17),
      activity: [{ text: 'Created in Backlog', at: ts(13, 9) }, { text: 'Moved Backlog → To Do', at: ts(12, 11) }, { text: 'Moved To Do → In Progress (started)', at: ts(10, 10) }, { text: 'Moved Review → Done (completed)', at: ts(2, 17) }],
      comments: [{ id: uid('cmt'), author: 'Sam Chen', text: 'Published and linked from the board help note.', at: ts(2, 17, 30) }]
    }),
    mk({
      id: 'card-seed-icons', title: 'Swap emoji icons for drawn pins', color: 'yellow', priority: 'Medium', category: 'Design',
      columnId: 'col-done', assignees: ['Maya Patel'], labels: ['Design'], due: dateKey(new Date(Date.now() - 1 * DAY)),
      desc: 'Replace emoji in card actions with small inline SVG pins so the board renders identically across platforms.',
      checklist: [{ id: uid('sub'), text: 'Draw pin + pencil SVGs', done: true }, { id: uid('sub'), text: 'Swap in all card buttons', done: true }],
      createdAt: ts(8, 12), startedAt: ts(6, 11), completedAt: ts(1, 12),
      activity: [{ text: 'Created in To Do', at: ts(8, 12) }, { text: 'Moved To Do → In Progress (started)', at: ts(6, 11) }, { text: 'Moved In Progress → Review', at: ts(3, 16) }, { text: 'Moved Review → Done (completed)', at: ts(1, 12) }]
    })
  ];
  const historyCounts = [
    [2, 1, 0, 0, 0], [2, 2, 1, 0, 0], [1, 2, 1, 1, 0], [1, 2, 2, 1, 0], [1, 1, 2, 1, 1],
    [2, 1, 2, 1, 1], [1, 2, 2, 1, 1], [1, 1, 2, 1, 2], [1, 2, 2, 0, 2], [1, 1, 2, 1, 2],
    [1, 1, 2, 1, 2], [1, 1, 2, 1, 2], [1, 1, 2, 1, 2], [1, 1, 2, 1, 2]
  ];
  const colIds = columns.map((c) => c.id);
  const snapshots = historyCounts.map((counts, i) => {
    const d = new Date(Date.now() - (historyCounts.length - 1 - i) * DAY);
    const obj = {};
    colIds.forEach((id, j) => { obj[id] = counts[j] || 0; });
    return { date: dateKey(d), counts: obj };
  });
  return {
    columns, cards,
    members: ['Alex Rivera', 'Sam Chen', 'Maya Patel', 'Jordan Lee', 'Priya Nair'],
    snapshots,
    settings: { swimlane: 'none', lighting: 'day', filters: { search: '', assignees: [], labels: [], due: '', blockedOnly: false } }
  };
}

/* ---------------- State ---------------- */
let state = null;
let editingCardId = null;   // null = create mode when modal open
let draft = null;
let editingColId = null;
let editingPolicyId = null;
let lastTrigger = null;
let dragCardId = null;
let suppressClickUntil = 0;
let confirmResolver = null;

function normalizeState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  s.columns = Array.isArray(s.columns) ? s.columns : [];
  s.cards = Array.isArray(s.cards) ? s.cards : [];
  s.members = Array.isArray(s.members) && s.members.length ? s.members : ['Alex Rivera', 'Sam Chen', 'Maya Patel', 'Jordan Lee', 'Priya Nair'];
  s.snapshots = Array.isArray(s.snapshots) ? s.snapshots : [];
  s.settings = Object.assign({ swimlane: 'none', lighting: 'day', filters: {} }, s.settings || {});
  s.settings.filters = Object.assign({ search: '', assignees: [], labels: [], due: '', blockedOnly: false }, s.settings.filters || {});
  for (const c of s.columns) {
    c.id = c.id || uid('col'); c.title = c.title || 'Column';
    c.wipLimit = Number(c.wipLimit) > 0 ? Number(c.wipLimit) : 0;
    c.policy = c.policy || '';
    if (c.isDone === undefined) c.isDone = /done/i.test(c.title);
    if (c.isProgress === undefined) c.isProgress = /progress/i.test(c.title);
  }
  for (const card of s.cards) {
    card.id = card.id || uid('card');
    card.title = card.title || 'Untitled'; card.desc = card.desc || '';
    card.color = ['yellow', 'pink', 'blue', 'green'].includes(card.color) ? card.color : 'yellow';
    card.priority = ['High', 'Medium', 'Low'].includes(card.priority) ? card.priority : 'Medium';
    card.category = card.category || '';
    card.assignees = Array.isArray(card.assignees) ? card.assignees : [];
    card.labels = Array.isArray(card.labels) ? card.labels : [];
    card.checklist = Array.isArray(card.checklist) ? card.checklist : [];
    card.comments = Array.isArray(card.comments) ? card.comments : [];
    card.links = Array.isArray(card.links) ? card.links : [];
    card.activity = Array.isArray(card.activity) ? card.activity : [];
    card.blocked = !!card.blocked;
    card.blockerReason = card.blockerReason || '';
    card.createdAt = card.createdAt || new Date().toISOString();
    if (card.rotation === undefined) card.rotation = randRotation();
  }
  for (const snap of s.snapshots) { snap.date = snap.date || dateKey(); snap.counts = snap.counts || {}; }
  return s;
}
function randRotation() { return Math.round((Math.random() * 2.4 - 1.2) * 10) / 10; }

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (e) { toast('Could not save to local storage (storage may be full). Export a backup, then clear some space.', 'error'); }
}
function recordTodaySnapshot() {
  const today = dateKey();
  const counts = {};
  for (const col of state.columns) counts[col.id] = state.cards.filter((c) => c.columnId === col.id).length;
  const existing = state.snapshots.find((s) => s.date === today);
  if (existing) existing.counts = counts;
  else state.snapshots.push({ date: today, counts });
  state.snapshots.sort((a, b) => a.date.localeCompare(b.date));
  if (state.snapshots.length > 180) state.snapshots = state.snapshots.slice(-180);
}
function persist() { recordTodaySnapshot(); save(); }

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeState(JSON.parse(raw));
      if (parsed.columns.length && parsed.cards.length !== undefined) { state = parsed; return; }
    }
  } catch (e) { /* fall through to seed */ }
  state = seedState();
  persist();
}

/* ---------------- Helpers ---------------- */
const cardById = (id) => state.cards.find((c) => c.id === id);
const colById = (id) => state.columns.find((c) => c.id === id);
const colIndex = (id) => state.columns.findIndex((c) => c.id === id);
const cardsInColumn = (colId, excludeId) => state.cards.filter((c) => c.columnId === colId && c.id !== excludeId);
function logActivity(card, text) { card.activity.push({ text, at: new Date().toISOString() }); }

function dueStatus(card) {
  if (!card.due) return 'none';
  const col = colById(card.columnId);
  if (col && col.isDone) return 'done';
  const due = parseLocalDate(card.due); due.setHours(23, 59, 59, 999);
  const now = new Date();
  if (due < now) return 'overdue';
  if (due.getTime() - now.getTime() <= 2 * DAY) return 'soon';
  return 'upcoming';
}
function dueBadge(card) {
  const st = dueStatus(card);
  if (st === 'none' || st === 'done' || !card.due) return '';
  const due = parseLocalDate(card.due);
  const label = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const dayDiff = Math.round((due.getTime() - startOfToday.getTime()) / DAY);
  if (st === 'overdue') {
    return `<span class="badge overdue" title="Due ${esc(card.due)}">OVERDUE · ${esc(label)} (${Math.max(1, -dayDiff)}d ago)</span>`;
  }
  if (st === 'soon') {
    return `<span class="badge due-soon" title="Due ${esc(card.due)}">DUE SOON · ${dayDiff <= 0 ? 'today' : dayDiff === 1 ? 'tomorrow' : dayDiff + 'd'} (${esc(label)})</span>`;
  }
  return `<span class="badge" title="Due ${esc(card.due)}">📅 ${esc(label)}</span>`;
}
function matchesFilters(card) {
  const f = state.settings.filters;
  const q = (f.search || '').trim().toLowerCase();
  if (q) {
    const hay = [card.title, card.desc, card.category, (card.labels || []).join(' '), (card.assignees || []).join(' ')].join(' ').toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (f.assignees && f.assignees.length && !f.assignees.some((a) => card.assignees.includes(a))) return false;
  if (f.labels && f.labels.length && !f.labels.some((l) => card.labels.includes(l))) return false;
  if (f.blockedOnly && !card.blocked) return false;
  if (f.due) {
    const st = dueStatus(card);
    if (f.due === 'overdue' && st !== 'overdue') return false;
    if (f.due === 'soon' && st !== 'soon') return false;
    if (f.due === 'upcoming' && st !== 'upcoming') return false;
    if (f.due === 'none' && card.due) return false;
  }
  return true;
}
function toast(msg, type = '') {
  const wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  el.setAttribute('role', 'status');
  el.addEventListener('click', () => el.remove());
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 4600);
}
function showConfirm(title, body, okLabel = 'Continue anyway') {
  return new Promise((resolve) => {
    confirmResolver = resolve;
    $('#confirmTitle').textContent = title;
    $('#confirmBody').textContent = body;
    $('#confirmOk').textContent = okLabel;
    const m = $('#confirmModal');
    m.hidden = false;
    $('#confirmOk').focus();
  });
}
function closeConfirm(result) {
  $('#confirmModal').hidden = true;
  if (confirmResolver) { confirmResolver(result); confirmResolver = null; }
}
async function wipGate(colId, card, isNew) {
  const col = colById(colId);
  if (!col || !col.wipLimit) return true;
  const others = cardsInColumn(colId, isNew ? null : card.id).length;
  if (others < col.wipLimit) return true;
  toast(`“${col.title}” is at its WIP limit (${others} / ${col.wipLimit}).`, 'warn');
  return showConfirm(
    `WIP limit reached in “${col.title}”`,
    `This column allows ${col.wipLimit} cards and already holds ${others}. Moving “${card.title}” in anyway would break flow — finish or move something out first?`,
    'Put it in anyway'
  );
}
function applyTransitionTimestamps(card, fromColId, toColId) {
  const from = fromColId ? colById(fromColId) : null;
  const to = colById(toColId);
  if (!to || fromColId === toColId) return;
  const now = new Date().toISOString();
  if (to.isProgress && !card.startedAt) card.startedAt = now;
  if (to.isDone) card.completedAt = now;
  else if (from && from.isDone) card.completedAt = null;
  logActivity(card, `Moved ${from ? from.title : '—'} → ${to.title}${to.isDone ? ' (completed)' : to.isProgress && card.startedAt === now ? ' (started)' : ''}`);
}

/* ---------------- Move / reorder ---------------- */
async function moveCard(cardId, toColId, beforeId = null) {
  const card = cardById(cardId);
  if (!card || !colById(toColId)) return false;
  const fromColId = card.columnId;
  if (fromColId !== toColId) {
    const ok = await wipGate(toColId, card, false);
    if (!ok) { toast('Move cancelled — WIP limit respected.', 'warn'); renderBoard(); return false; }
  }
  const idx = state.cards.indexOf(card);
  state.cards.splice(idx, 1);
  applyTransitionTimestamps(card, fromColId, toColId);
  card.columnId = toColId;
  card.rotation = randRotation();
  let insertAt = state.cards.length;
  if (beforeId) {
    const bi = state.cards.findIndex((c) => c.id === beforeId);
    if (bi >= 0) insertAt = bi;
  } else {
    for (let i = state.cards.length - 1; i >= 0; i--) {
      if (state.cards[i].columnId === toColId) { insertAt = i + 1; break; }
    }
  }
  state.cards.splice(insertAt, 0, card);
  persist();
  renderBoard();
  return true;
}

/* ---------------- Rendering: notes ---------------- */
function noteElement(card) {
  const el = document.createElement('article');
  const col = colById(card.columnId);
  el.className = 'sticky-note c-' + card.color + (card.blocked ? ' is-blocked' : '');
  el.dataset.cardId = card.id;
  el.tabIndex = 0;
  el.draggable = true;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', `${card.title}. Press Enter to edit, Control plus arrow keys to move between columns.`);
  el.style.setProperty('--rot', (card.rotation ?? randRotation()) + 'deg');

  const pin = document.createElement('div');
  pin.className = 'pushpin pin-' + card.priority;
  pin.title = card.blocked ? 'Blocked' : card.priority + ' priority';
  el.appendChild(pin);

  const actions = document.createElement('div');
  actions.className = 'note-actions';
  const editBtn = document.createElement('button');
  editBtn.type = 'button'; editBtn.title = 'Open clipboard editor'; editBtn.textContent = '✎'; editBtn.setAttribute('aria-label', 'Edit ' + card.title);
  editBtn.addEventListener('click', (e) => { e.stopPropagation(); openCardModal(card.id, editBtn); });
  const delBtn = document.createElement('button');
  delBtn.type = 'button'; delBtn.title = 'Delete note'; delBtn.textContent = '🗑'; delBtn.setAttribute('aria-label', 'Delete ' + card.title);
  delBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    await deleteCard(card.id);
  });
  actions.append(editBtn, delBtn);
  el.appendChild(actions);

  const title = document.createElement('div');
  title.className = 'note-title';
  title.textContent = card.title;
  el.appendChild(title);

  if (card.desc) {
    const d = document.createElement('p');
    d.className = 'note-desc'; d.textContent = card.desc;
    el.appendChild(d);
  }

  const meta = document.createElement('div');
  meta.className = 'note-meta';
  let metaHtml = '';
  for (const a of card.assignees) metaHtml += `<span class="badge avatar" title="${esc(a)}">${esc(initials(a))}</span>`;
  for (const l of card.labels) {
    const [bg, fg] = labelStyle(l);
    metaHtml += `<span class="label-chip" style="background:${bg};color:${fg}">${esc(l)}</span>`;
  }
  if (card.category) metaHtml += `<span class="badge">🗂 ${esc(card.category)}</span>`;
  if (card.blocked) metaHtml += `<span class="badge blocked-badge">🚫 Blocked</span>`;
  metaHtml += dueBadge(card);
  if (card.comments && card.comments.length) metaHtml += `<span class="badge" title="Comments">💬 ${card.comments.length}</span>`;
  if (card.links && card.links.length) metaHtml += `<span class="badge" title="Links">🔗 ${card.links.length}</span>`;
  meta.innerHTML = metaHtml;
  if (metaHtml) el.appendChild(meta);

  if (card.checklist && card.checklist.length) {
    const done = card.checklist.filter((s) => s.done).length;
    const pct = Math.round((done / card.checklist.length) * 100);
    const wrap = document.createElement('div');
    wrap.className = 'check-progress';
    wrap.innerHTML = `<span>☑ ${done}/${card.checklist.length}</span><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Checklist progress"><div class="fill" style="width:${pct}%"></div></div>`;
    el.appendChild(wrap);
  }

  if (card.blocked) {
    const st = document.createElement('div');
    st.className = 'stamp blocked'; st.textContent = 'BLOCKED';
    st.title = card.blockerReason || '';
    el.appendChild(st);
  } else if (col && col.isDone) {
    const st = document.createElement('div');
    st.className = 'stamp done'; st.textContent = 'COMPLETED';
    el.appendChild(st);
  }

  el.addEventListener('click', () => {
    if (Date.now() < suppressClickUntil) return;
    openCardModal(card.id, el);
  });
  el.addEventListener('keydown', async (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (e.target.closest('button')) return;
      e.preventDefault(); openCardModal(card.id, el);
    } else if (e.ctrlKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const i = colIndex(card.columnId);
      const target = state.columns[i + (e.key === 'ArrowRight' ? 1 : -1)];
      if (target) await moveCard(card.id, target.id);
      else toast('No column in that direction.');
    }
  });
  el.addEventListener('dragstart', (e) => {
    dragCardId = card.id;
    el.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', card.id); } catch (err) { /* noop */ }
  });
  el.addEventListener('dragend', () => {
    el.classList.remove('dragging');
    $$('.drag-over, .drop-hint').forEach((n) => n.classList.remove('drag-over', 'drop-hint'));
    dragCardId = null;
  });
  el.addEventListener('dragover', (e) => { if (dragCardId && dragCardId !== card.id) { e.preventDefault(); e.stopPropagation(); el.classList.add('drop-hint'); } });
  el.addEventListener('dragleave', () => el.classList.remove('drop-hint'));
  el.addEventListener('drop', async (e) => {
    e.preventDefault(); e.stopPropagation();
    el.classList.remove('drop-hint');
    const id = dragCardId || safeTextData(e);
    if (id && id !== card.id) { suppressClickUntil = Date.now() + 300; await moveCard(id, card.columnId, card.id); }
  });
  return el;
}
function safeTextData(e) { try { return e.dataTransfer.getData('text/plain'); } catch (err) { return ''; } }

/* ---------------- Rendering: columns ---------------- */
function attachDropZone(elm, colId) {
  elm.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; elm.classList.add('drag-over'); });
  elm.addEventListener('dragleave', () => elm.classList.remove('drag-over'));
  elm.addEventListener('drop', async (e) => {
    e.preventDefault(); elm.classList.remove('drag-over');
    const id = dragCardId || safeTextData(e);
    if (id) { suppressClickUntil = Date.now() + 300; await moveCard(id, colId); }
  });
}
function columnHead(col, visibleCount, totalCount) {
  const wrap = document.createElement('div');
  wrap.className = 'col-head';
  const full = col.wipLimit > 0 && totalCount >= col.wipLimit;
  const near = col.wipLimit > 0 && !full && totalCount >= col.wipLimit - 1;
  if (full) wrap.classList.add('wip-full'); else if (near) wrap.classList.add('wip-near');
  const wipText = col.wipLimit ? `${totalCount} / ${col.wipLimit}` : `${totalCount}`;
  const titleHtml = editingColId === col.id
    ? `<input class="col-rename-input" value="${esc(col.title)}" maxlength="24" aria-label="Column name">`
    : `<span class="col-title">${esc(col.title)}</span>`;
  wrap.innerHTML = `<div class="tape-title">${titleHtml}<span class="wip-badge" title="${col.wipLimit ? 'WIP limit' : 'Card count'}${visibleCount !== totalCount ? ` · showing ${visibleCount}` : ''}">${wipText}</span></div>`;
  if (editingColId === col.id) {
    const input = $('.col-rename-input', wrap);
    input.focus(); input.select();
    const commit = () => {
      const v = input.value.trim();
      editingColId = null;
      if (!v) { renderBoard(); return; }
      col.title = v;
      persist(); renderBoard(); toast(`Column renamed to “${v}”.`);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { editingColId = null; renderBoard(); } });
    input.addEventListener('blur', commit);
  }
  const tools = document.createElement('div');
  tools.className = 'col-tools';
  const mkBtn = (label, title, fn, cls = '') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tool-btn ' + cls; b.textContent = label; b.title = title;
    b.addEventListener('click', fn);
    return b;
  };
  const i = colIndex(col.id);
  tools.append(
    mkBtn('✎ Rename', 'Rename column', () => { editingColId = col.id; renderBoard(); }),
    mkBtn('◀', 'Move column left', () => moveColumn(col.id, -1)),
    mkBtn('▶', 'Move column right', () => moveColumn(col.id, 1)),
    mkBtn('📜 Policy', 'Edit policy / Definition of Done', () => { editingPolicyId = editingPolicyId === col.id ? null : col.id; renderBoard(); }),
    mkBtn('🗑', 'Delete column', async () => {
      if (state.columns.length <= 1) { toast('A board needs at least one column.', 'warn'); return; }
      const n = cardsInColumn(col.id).length;
      const ok = await showConfirm('Delete column?', `Delete “${col.title}”${n ? ` and its ${n} note${n === 1 ? '' : 's'}` : ''}? This cannot be undone.`, 'Delete column');
      if (!ok) return;
      state.cards = state.cards.filter((c) => c.columnId !== col.id);
      state.columns = state.columns.filter((c) => c.id !== col.id);
      persist(); renderBoard(); toast(`Column “${col.title}” deleted.`);
    }, 'danger')
  );
  const wipLabel = document.createElement('label');
  wipLabel.className = 'wip-edit';
  wipLabel.innerHTML = `WIP <input type="number" min="0" max="99" value="${col.wipLimit || ''}" placeholder="∞" title="0 or blank = no limit">`;
  const wipInput = $('input', wipLabel);
  wipInput.addEventListener('change', () => {
    const v = parseInt(wipInput.value, 10);
    col.wipLimit = Number.isFinite(v) && v > 0 ? v : 0;
    persist(); renderBoard();
    toast(col.wipLimit ? `WIP limit for “${col.title}” set to ${col.wipLimit}.` : `WIP limit cleared for “${col.title}”.`);
  });
  tools.appendChild(wipLabel);
  wrap.appendChild(tools);
  return wrap;
}
function policyCard(col) {
  const wrap = document.createElement('div');
  wrap.className = 'policy-card';
  if (editingPolicyId === col.id) {
    wrap.innerHTML = `<strong>Definition of Done / Policy</strong>
      <textarea rows="3" maxlength="400" aria-label="Column policy">${esc(col.policy)}</textarea>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" class="btn btn-paper btn-sm" data-act="save">Save policy</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="cancel">Cancel</button>
      </div>`;
    $('[data-act=save]', wrap).addEventListener('click', () => {
      col.policy = $('textarea', wrap).value.trim();
      editingPolicyId = null; persist(); renderBoard(); toast('Policy updated.');
    });
    $('[data-act=cancel]', wrap).addEventListener('click', () => { editingPolicyId = null; renderBoard(); });
  } else {
    wrap.innerHTML = `<strong>Definition of Done / Policy</strong><span>${esc(col.policy || 'No policy written yet — click 📜 Policy to pin one up.')}</span>`;
  }
  return wrap;
}
function moveColumn(colId, dir) {
  const i = colIndex(colId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= state.columns.length) return;
  [state.columns[i], state.columns[j]] = [state.columns[j], state.columns[i]];
  persist(); renderBoard();
}

function renderStandard(root) {
  const row = document.createElement('div');
  row.className = 'columns-row';
  row.style.setProperty('grid-template-columns', `repeat(${state.columns.length}, minmax(275px, 1fr))`);
  for (const col of state.columns) {
    const all = cardsInColumn(col.id);
    const visible = all.filter(matchesFilters);
    const section = document.createElement('section');
    section.className = 'column';
    section.dataset.colId = col.id;
    section.setAttribute('aria-label', col.title + ' column');
    section.appendChild(columnHead(col, visible.length, all.length));
    section.appendChild(policyCard(col));
    const body = document.createElement('div');
    body.className = 'col-body';
    body.dataset.colId = col.id;
    attachDropZone(body, col.id);
    for (const card of visible) body.appendChild(noteElement(card));
    section.appendChild(body);
    const add = document.createElement('button');
    add.type = 'button'; add.className = 'add-card-btn'; add.textContent = '＋ Pin a note here';
    add.addEventListener('click', (e) => openCardModal(null, add, col.id));
    section.appendChild(add);
    row.appendChild(section);
  }
  root.appendChild(row);
}
function laneKey(card, mode) {
  if (mode === 'priority') return card.priority || 'Medium';
  if (mode === 'assignee') return (card.assignees && card.assignees[0]) || 'Unassigned';
  return card.category || 'General';
}
function renderSwimlanes(root) {
  const mode = state.settings.swimlane;
  const visibleAll = state.cards.filter(matchesFilters);
  let lanes = [...new Set(visibleAll.map((c) => laneKey(c, mode)))];
  if (mode === 'priority') lanes = ['High', 'Medium', 'Low'].filter((l) => lanes.includes(l));
  else lanes.sort((a, b) => a.localeCompare(b));
  const wrap = document.createElement('div');
  wrap.className = 'swim-wrap';
  const cols = state.columns.length;
  const template = `220px repeat(${cols}, minmax(260px, 1fr))`;
  const headRow = document.createElement('div');
  headRow.className = 'swim-head-row';
  headRow.style.gridTemplateColumns = template;
  headRow.innerHTML = `<div class="swim-col-head">Lane ↓ ＼ Column →</div>` + state.columns.map((c) => {
    const n = cardsInColumn(c.id).filter(matchesFilters).length;
    return `<div class="swim-col-head">${esc(c.title)} <span class="wip-badge">${c.wipLimit ? n + ' / ' + c.wipLimit : n}</span></div>`;
  }).join('');
  wrap.appendChild(headRow);
  if (!lanes.length) {
    const p = document.createElement('p');
    p.className = 'empty-board'; p.textContent = 'No lanes match the current filters.';
    wrap.appendChild(p);
  }
  for (const lane of lanes) {
    const row = document.createElement('div');
    row.className = 'swim-row';
    row.style.gridTemplateColumns = template;
    const laneCards = visibleAll.filter((c) => laneKey(c, mode) === lane);
    const label = document.createElement('div');
    label.className = 'swim-lane-label';
    label.innerHTML = `<span>${esc(lane)}</span><small>${laneCards.length} note${laneCards.length === 1 ? '' : 's'}</small>`;
    row.appendChild(label);
    for (const col of state.columns) {
      const cell = document.createElement('div');
      cell.className = 'swim-cell';
      cell.dataset.colId = col.id;
      attachDropZone(cell, col.id);
      for (const card of laneCards.filter((c) => c.columnId === col.id)) cell.appendChild(noteElement(card));
      row.appendChild(cell);
    }
    wrap.appendChild(row);
  }
  root.appendChild(wrap);
}
function renderBoard() {
  const root = $('#boardRoot');
  root.innerHTML = '';
  $('#emptyBoard').hidden = state.columns.length > 0;
  if (!state.columns.length) return;
  if (state.settings.swimlane === 'none') renderStandard(root);
  else renderSwimlanes(root);
  const total = state.cards.length;
  const shown = state.cards.filter(matchesFilters).length;
  $('#resultCount').textContent = shown === total ? `${total} notes` : `${shown} of ${total} notes shown`;
}

/* ---------------- Filters UI ---------------- */
function populateFilterOptions() {
  const f = state.settings.filters;
  const fill = (sel, values, selected) => {
    const keep = new Set(selected || []);
    sel.innerHTML = values.map((v) => `<option value="${esc(v)}" ${keep.has(v) ? 'selected' : ''}>${esc(v)}</option>`).join('');
  };
  const assignees = [...new Set([...state.members, ...state.cards.flatMap((c) => c.assignees)])].sort((a, b) => a.localeCompare(b));
  const labels = [...new Set(state.cards.flatMap((c) => c.labels))].sort((a, b) => a.localeCompare(b));
  fill($('#filterAssignee'), assignees, f.assignees);
  fill($('#filterLabel'), labels, f.labels);
}
function readFilterInputs() {
  const multi = (sel) => [...sel.selectedOptions].map((o) => o.value);
  state.settings.filters = {
    search: $('#filterSearch').value,
    assignees: multi($('#filterAssignee')),
    labels: multi($('#filterLabel')),
    due: $('#filterDue').value,
    blockedOnly: $('#filterBlocked').checked
  };
}
function applyFilterInputsFromState() {
  const f = state.settings.filters;
  $('#filterSearch').value = f.search || '';
  $('#filterDue').value = f.due || '';
  $('#filterBlocked').checked = !!f.blockedOnly;
}
function refreshFilters(saveToo = true) {
  readFilterInputs();
  if (saveToo) save();
  renderBoard();
}

/* ---------------- Card modal ---------------- */
function openCardModal(cardId, trigger = null, presetColId = null) {
  lastTrigger = trigger;
  const existing = cardId ? cardById(cardId) : null;
  editingCardId = existing ? existing.id : null;
  draft = existing ? clone(existing) : {
    id: uid('card'), title: '', desc: '', color: 'yellow', priority: 'Medium', category: '',
    columnId: presetColId || (state.columns[0] && state.columns[0].id) || '',
    assignees: [], labels: [], due: '', checklist: [], blocked: false, blockerReason: '',
    comments: [], links: [], activity: [], createdAt: new Date().toISOString(), startedAt: null, completedAt: null,
    rotation: randRotation()
  };
  $('#cardModalTitle').textContent = existing ? '📌 Clipboard — edit note' : '📌 New sticky note';
  $('#btnDeleteCard').hidden = !existing;
  $('#cardFormError').hidden = true;

  $('#fTitle').value = draft.title;
  $('#fDesc').value = draft.desc;
  $('#fPriority').value = draft.priority;
  $('#fCategory').value = draft.category || '';
  $('#fDue').value = draft.due || '';
  $$('input[name="fColor"]').forEach((r) => { r.checked = r.value === draft.color; });
  $('#fBlocked').checked = !!draft.blocked;
  $('#fBlockerReason').value = draft.blockerReason || '';
  $('#fBlockedWrap').hidden = !draft.blocked;
  $('#fCommentAuthor').value = '';
  $('#fCommentText').value = '';
  $('#fNewSubtask').value = '';
  $('#fLinkUrl').value = ''; $('#fLinkLabel').value = '';
  $('#fNewLabel').value = ''; $('#fNewMember').value = '';

  const colSel = $('#fColumn');
  colSel.innerHTML = state.columns.map((c) => `<option value="${esc(c.id)}" ${c.id === draft.columnId ? 'selected' : ''}>${esc(c.title)}</option>`).join('');
  if (!colSel.value && state.columns[0]) colSel.value = state.columns[0].id;
  draft.columnId = colSel.value;

  renderDraftAssignees(); renderDraftLabels(); renderDraftChecklist(); renderDraftLinks(); renderDraftComments(); renderDraftActivity(); renderDueBadge();
  $('#cardModal').hidden = false;
  setTimeout(() => $('#fTitle').focus(), 30);
}
function closeCardModal() {
  $('#cardModal').hidden = true;
  editingCardId = null; draft = null;
  renderBoard();
  if (lastTrigger && typeof lastTrigger.focus === 'function') { try { lastTrigger.focus(); } catch (e) { /* noop */ } }
}
function renderDueBadge() {
  const probe = Object.assign({}, draft, { due: $('#fDue').value });
  const html = dueBadge(probe);
  $('#fDueBadge').innerHTML = html ? `<span class="f-label">Status</span>${html}` : '';
}
function renderDraftAssignees() {
  const wrap = $('#fAssignees');
  wrap.innerHTML = '';
  const members = [...new Set([...state.members, ...state.cards.flatMap((c) => c.assignees), ...(draft.assignees || [])])];
  if (!members.length) { wrap.innerHTML = '<span class="muted small">No team members yet — add one below.</span>'; return; }
  for (const m of members) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toggle-chip';
    b.setAttribute('aria-pressed', String(draft.assignees.includes(m)));
    b.textContent = `${initials(m)} · ${m}`;
    b.title = m;
    b.addEventListener('click', () => {
      const i = draft.assignees.indexOf(m);
      if (i >= 0) draft.assignees.splice(i, 1); else draft.assignees.push(m);
      renderDraftAssignees();
    });
    wrap.appendChild(b);
  }
}
function renderDraftLabels() {
  const wrap = $('#fLabels');
  wrap.innerHTML = '';
  if (!draft.labels.length) wrap.innerHTML = '<span class="muted small">No labels yet.</span>';
  for (const l of draft.labels) {
    const [bg, fg] = labelStyle(l);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'label-chip'; b.style.background = bg; b.style.color = fg;
    b.style.border = '1px solid rgba(0,0,0,.2)'; b.style.cursor = 'pointer';
    b.textContent = l + ' ✕'; b.title = 'Remove label ' + l;
    b.addEventListener('click', () => { draft.labels = draft.labels.filter((x) => x !== l); renderDraftLabels(); });
    wrap.appendChild(b);
  }
  const known = [...new Set([...Object.keys(LABEL_STYLES), ...state.cards.flatMap((c) => c.labels)])].filter((l) => !draft.labels.includes(l)).sort();
  $('#suggestedLabels').innerHTML = known.length ? '<span class="muted small" style="align-self:center">Suggested:</span>' : '';
  for (const l of known) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '+ ' + l;
    b.addEventListener('click', () => { draft.labels.push(l); renderDraftLabels(); });
    $('#suggestedLabels').appendChild(b);
  }
}
function renderDraftChecklist() {
  const wrap = $('#fChecklist');
  wrap.innerHTML = '';
  if (!draft.checklist.length) wrap.innerHTML = '<p class="muted small">No subtasks yet.</p>';
  draft.checklist.forEach((item) => {
    const lab = document.createElement('label');
    if (item.done) lab.className = 'done';
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = !!item.done;
    cb.setAttribute('aria-label', 'Toggle subtask: ' + item.text);
    cb.addEventListener('change', () => { item.done = cb.checked; renderDraftChecklist(); });
    const span = document.createElement('span'); span.textContent = item.text;
    const rm = document.createElement('button');
    rm.type = 'button'; rm.className = 'mini-remove'; rm.textContent = '✕'; rm.title = 'Delete subtask'; rm.setAttribute('aria-label', 'Delete subtask ' + item.text);
    rm.addEventListener('click', () => { draft.checklist = draft.checklist.filter((x) => x.id !== item.id); renderDraftChecklist(); });
    lab.append(cb, span, rm);
    wrap.appendChild(lab);
  });
}
function renderDraftLinks() {
  const wrap = $('#fLinks');
  wrap.innerHTML = '';
  if (!draft.links.length) wrap.innerHTML = '<p class="muted small">No attachments or links.</p>';
  draft.links.forEach((link) => {
    const row = document.createElement('div');
    row.className = 'link-row';
    const a = document.createElement('a');
    a.href = safeHref(link.url); a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = link.label || link.url;
    const note = document.createElement('div');
    note.className = 'small muted'; note.textContent = link.url;
    const rm = document.createElement('button');
    rm.type = 'button'; rm.className = 'mini-remove'; rm.textContent = '✕'; rm.title = 'Remove link';
    rm.addEventListener('click', () => { draft.links = draft.links.filter((x) => x.id !== link.id); renderDraftLinks(); });
    row.append(a, note, rm);
    wrap.appendChild(row);
  });
}
function renderDraftComments() {
  const wrap = $('#fComments');
  wrap.innerHTML = '';
  if (!draft.comments.length) wrap.innerHTML = '<p class="muted small">No comments yet — start the conversation below.</p>';
  for (const c of [...draft.comments].sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
    const d = document.createElement('div');
    d.className = 'comment';
    d.innerHTML = `<small>💬 ${esc(c.author || 'Anonymous')} · ${esc(fmtDate(c.at))}</small><div>${esc(c.text)}</div>`;
    wrap.appendChild(d);
  }
}
function renderDraftActivity() {
  const wrap = $('#fActivity');
  wrap.innerHTML = '';
  if (!draft.activity.length) { wrap.innerHTML = '<li>No activity logged yet.</li>'; return; }
  for (const a of [...draft.activity].reverse()) {
    const li = document.createElement('li');
    li.textContent = `${fmtDate(a.at)} — ${a.text}`;
    wrap.appendChild(li);
  }
}
function formError(msg) {
  const el = $('#cardFormError');
  el.textContent = msg; el.hidden = false;
}
async function deleteCard(cardId) {
  const card = cardById(cardId);
  if (!card) return;
  const ok = await showConfirm('Delete sticky note?', `Delete “${card.title}”? Its comments and history go with it.`, 'Delete note');
  if (!ok) return;
  state.cards = state.cards.filter((c) => c.id !== cardId);
  persist();
  if (editingCardId === cardId) closeCardModal(); else renderBoard();
  toast('Note deleted.');
}

async function saveCardFromForm(e) {
  e.preventDefault();
  if (!draft) return;
  const title = $('#fTitle').value.trim();
  if (!title) { formError('Give the note a title first.'); $('#fTitle').focus(); return; }
  const blocked = $('#fBlocked').checked;
  const blockerReason = $('#fBlockerReason').value.trim();
  if (blocked && !blockerReason) { formError('Blocked notes need a blocker reason — who or what are we waiting on?'); $('#fBlockerReason').focus(); return; }
  const targetColId = $('#fColumn').value;
  if (!targetColId || !colById(targetColId)) { formError('Pick a column for this note.'); return; }

  const isNew = !editingCardId;
  draft.title = title;
  draft.desc = $('#fDesc').value.trim();
  draft.priority = $('#fPriority').value;
  draft.category = $('#fCategory').value.trim();
  draft.due = $('#fDue').value || '';
  draft.color = ($('input[name="fColor"]:checked') || {}).value || 'yellow';
  draft.blocked = blocked;
  draft.blockerReason = blocked ? blockerReason : '';

  const existing = isNew ? null : cardById(editingCardId);
  const fromColId = existing ? existing.columnId : null;
  if (fromColId !== targetColId) {
    const ok = await wipGate(targetColId, draft, isNew);
    if (!ok) { formError(`“${colById(targetColId).title}” is at its WIP limit. Choose another column, or move a card out first.`); return; }
  }

  if (isNew) {
    draft.columnId = targetColId;
    const to = colById(targetColId);
    if (to.isProgress) draft.startedAt = new Date().toISOString();
    if (to.isDone) draft.completedAt = new Date().toISOString();
    logActivity(draft, `Created in ${to.title}${draft.blocked ? ' (blocked)' : ''}`);
    state.cards.push(draft);
  } else {
    const wasBlocked = existing.blocked;
    Object.assign(existing, clone(draft));
    existing.columnId = fromColId;
    if (fromColId !== targetColId) {
      applyTransitionTimestamps(existing, fromColId, targetColId);
      existing.columnId = targetColId;
      moveWithinArray(existing, targetColId, null);
    }
    if (blocked && !wasBlocked) logActivity(existing, 'Flagged BLOCKED — ' + blockerReason);
    if (!blocked && wasBlocked) logActivity(existing, 'Blocker cleared');
    if (fromColId === targetColId) logActivity(existing, 'Edited note details');
    draft = existing;
  }
  persist();
  closeCardModal();
  populateFilterOptions();
  toast(isNew ? `📌 “${title}” pinned to ${colById(targetColId).title}.` : `Note saved.`);
}
function moveWithinArray(card, colId, beforeId) {
  const i = state.cards.indexOf(card);
  if (i >= 0) state.cards.splice(i, 1);
  let at = state.cards.length;
  if (beforeId) { const bi = state.cards.findIndex((c) => c.id === beforeId); if (bi >= 0) at = bi; }
  else for (let k = state.cards.length - 1; k >= 0; k--) { if (state.cards[k].columnId === colId) { at = k + 1; break; } }
  state.cards.splice(at, 0, card);
}

/* ---------------- Analytics ---------------- */
function computeMetrics() {
  const completed = state.cards.filter((c) => c.completedAt);
  const leadDays = completed.map((c) => (new Date(c.completedAt) - new Date(c.createdAt)) / DAY).filter((n) => Number.isFinite(n) && n >= 0);
  const cycleDays = completed.filter((c) => c.startedAt).map((c) => (new Date(c.completedAt) - new Date(c.startedAt)) / DAY).filter((n) => Number.isFinite(n) && n >= 0);
  const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const fmtAvg = (v) => v === null ? '—' : (v < 1 ? Math.round(v * 10) / 10 + 'd' : Math.round(v * 10) / 10 + ' days');
  return {
    completed: completed.length,
    avgLead: fmtAvg(avg(leadDays)),
    avgCycle: fmtAvg(avg(cycleDays)),
    avgLeadRaw: avg(leadDays),
    total: state.cards.length,
    blocked: state.cards.filter((c) => c.blocked).length,
    overdue: state.cards.filter((c) => dueStatus(c) === 'overdue').length
  };
}
function renderAnalytics() {
  const m = computeMetrics();
  $('#metricCards').innerHTML = [
    [m.completed, 'Completed notes'],
    [m.avgLead, 'Avg lead time'],
    [m.avgCycle, 'Avg cycle time'],
    [m.blocked, 'Blocked now'],
    [m.overdue, 'Overdue now'],
    [m.total, 'Total notes']
  ].map(([v, l]) => `<div class="metric"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');

  const snaps = [...state.snapshots].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  const cols = state.columns;
  const wrap = $('#cfdWrap');
  $('#cfdLegend').innerHTML = cols.map((c, i) => `<span><i style="background:${CFD_COLORS[i % CFD_COLORS.length]}"></i>${esc(c.title)}</span>`).join('');
  if (snaps.length < 2 || !cols.length) {
    wrap.innerHTML = '<p class="muted small">Not enough daily snapshots yet — the flow diagram builds up as the board is used day to day.</p>';
    return;
  }
  const W = 760, H = 300, padL = 38, padR = 14, padT = 16, padB = 36;
  const iw = W - padL - padR, ih = H - padT - padB;
  const totals = snaps.map((s) => cols.reduce((sum, c) => sum + (Number(s.counts[c.id]) || 0), 0));
  const maxY = Math.max(1, ...totals);
  const x = (i) => padL + (snaps.length === 1 ? iw / 2 : (i / (snaps.length - 1)) * iw);
  const y = (v) => padT + ih - (v / maxY) * ih;
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cumulative flow diagram: cards per column over time">`;
  for (let g = 0; g <= maxY; g++) {
    svg += `<line x1="${padL}" y1="${y(g)}" x2="${W - padR}" y2="${y(g)}" stroke="rgba(59,130,246,.25)" stroke-width="1"/><text x="${padL - 7}" y="${y(g) + 4}" text-anchor="end" font-size="11" fill="#57534e">${g}</text>`;
  }
  cols.forEach((col, ci) => {
    const lower = snaps.map((s, i) => {
      let acc = 0;
      for (let k = 0; k < ci; k++) acc += Number(s.counts[cols[k].id]) || 0;
      return acc;
    });
    const upper = snaps.map((s, i) => lower[i] + (Number(s.counts[col.id]) || 0));
    let d = `M ${x(0).toFixed(1)} ${y(upper[0]).toFixed(1)}`;
    upper.forEach((v, i) => { if (i) d += ` L ${x(i).toFixed(1)} ${y(v).toFixed(1)}`; });
    for (let i = snaps.length - 1; i >= 0; i--) d += ` L ${x(i).toFixed(1)} ${y(lower[i]).toFixed(1)}`;
    d += ' Z';
    svg += `<path d="${d}" fill="${CFD_COLORS[ci % CFD_COLORS.length]}" fill-opacity="0.72" stroke="rgba(30,27,20,.35)" stroke-width="1"><title>${esc(col.title)}</title></path>`;
  });
  const step = Math.ceil(snaps.length / 7);
  snaps.forEach((s, i) => {
    if (i % step === 0 || i === snaps.length - 1) svg += `<text x="${x(i)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#57534e">${esc(fmtDay(s.date))}</text>`;
    svg += `<circle cx="${x(i)}" cy="${y(totals[i])}" r="2.6" fill="#292524"><title>${esc(s.date)} — ${totals[i]} notes total</title></circle>`;
  });
  svg += `</svg>`;
  wrap.innerHTML = svg;
}

/* ---------------- Import / Export ---------------- */
function exportState() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'lunkanban-backup-' + dateKey() + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Board exported as JSON backup.');
}
async function importStateFile(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const candidate = parsed && parsed.columns ? parsed : (parsed && parsed.state ? parsed.state : null);
    if (!candidate || !Array.isArray(candidate.columns) || !Array.isArray(candidate.cards)) throw new Error('shape');
    const ok = await showConfirm('Replace the current board?', `Importing “${file.name}” will replace all columns and notes on this board. Export a backup first if you have not already.`, 'Import anyway');
    if (!ok) return;
    state = normalizeState(candidate);
    persist();
    applyLighting(); syncShelfControls(); populateFilterOptions(); renderBoard();
    toast('Board imported successfully.');
  } catch (e) {
    toast('That file is not a valid Lunkanban backup (expected JSON with columns and cards).', 'error');
  }
}

/* ---------------- Lighting / shelf sync ---------------- */
function applyLighting() {
  const lamp = state.settings.lighting === 'lamp';
  document.body.classList.toggle('lamp', lamp);
  const btn = $('#btnLighting');
  btn.textContent = lamp ? '☀️ Daylight' : '💡 Desk Lamp';
  btn.setAttribute('aria-pressed', String(lamp));
  btn.title = lamp ? 'Switch back to Daylight Studio' : 'Switch to Warm Desk Lamp lighting';
}
function syncShelfControls() {
  applyFilterInputsFromState();
  $('#viewSwimlane').value = state.settings.swimlane || 'none';
  applyLighting();
}

/* ---------------- PWA install prompt ---------------- */
function bindInstallPrompt() {
  const btn = $('#btnInstall');
  if (!btn) return;
  const showButton = () => { if (window.deferredInstallPrompt) btn.hidden = false; };
  window.addEventListener('pwa-install-available', showButton);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.deferredInstallPrompt = e;
    btn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    window.deferredInstallPrompt = null;
    btn.hidden = true;
    toast('Lunkanban installed — pin it, open it, offline works too.');
  });
  window.addEventListener('offline', () => toast('You are offline — Lunkanban keeps working from this device.', 'warn'));
  if (window.deferredInstallPrompt) btn.hidden = false;
  btn.addEventListener('click', async () => {
    const promptEvent = window.deferredInstallPrompt;
    if (!promptEvent) return;
    promptEvent.prompt();
    try {
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') toast('Installing Lunkanban…');
    } catch (err) { /* user dismissed or browser unavailable */ }
    window.deferredInstallPrompt = null;
    btn.hidden = true;
  });
}

/* ---------------- Events ---------------- */
function bindEvents() {
  bindInstallPrompt();
  $('#filterSearch').addEventListener('input', () => refreshFilters());
  $('#filterAssignee').addEventListener('change', () => refreshFilters());
  $('#filterLabel').addEventListener('change', () => refreshFilters());
  $('#filterDue').addEventListener('change', () => refreshFilters());
  $('#filterBlocked').addEventListener('change', () => refreshFilters());
  $('#btnClearFilters').addEventListener('click', () => {
    state.settings.filters = { search: '', assignees: [], labels: [], due: '', blockedOnly: false };
    syncShelfControls(); populateFilterOptions(); save(); renderBoard();
    toast('Filters cleared.');
  });
  $('#viewSwimlane').addEventListener('change', (e) => {
    state.settings.swimlane = e.target.value;
    save(); renderBoard();
    toast(e.target.value === 'none' ? 'Standard column view.' : `Swimlane view: grouped by ${e.target.value}.`);
  });
  $('#addColumnForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#newColumnName').value.trim();
    if (!name) { toast('Name the new column first.', 'warn'); $('#newColumnName').focus(); return; }
    if (state.columns.some((c) => c.title.toLowerCase() === name.toLowerCase())) { toast(`A column called “${name}” already exists.`, 'warn'); return; }
    state.columns.push({
      id: uid('col'), title: name, wipLimit: 0,
      policy: 'Write the criteria a note must meet before it can leave this column.',
      isProgress: /progress/i.test(name), isDone: /^done|complete/i.test(name)
    });
    $('#newColumnName').value = '';
    persist(); renderBoard();
    toast(`Column “${name}” added — drag notes onto it.`);
  });
  $('#btnNewCardTop').addEventListener('click', (e) => openCardModal(null, e.currentTarget));
  $('#btnLighting').addEventListener('click', () => {
    state.settings.lighting = state.settings.lighting === 'lamp' ? 'day' : 'lamp';
    save(); applyLighting();
    toast(state.settings.lighting === 'lamp' ? '💡 Warm Desk Lamp lighting on.' : '☀️ Daylight Studio lighting on.');
  });
  $('#btnExport').addEventListener('click', exportState);
  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) await importStateFile(f);
  });
  $('#btnReset').addEventListener('click', async () => {
    const ok = await showConfirm('Reset the demo board?', 'This clears every column and note in this browser and restores the sample board. Export a backup first if you want to keep your board.', 'Reset to demo');
    if (!ok) return;
    state = seedState();
    persist(); syncShelfControls(); populateFilterOptions(); renderBoard();
    toast('Demo board restored.');
  });
  $('#btnAnalytics').addEventListener('click', (e) => {
    lastTrigger = e.currentTarget;
    renderAnalytics();
    $('#analyticsModal').hidden = false;
    $('[data-close-analytics]').focus();
  });

  /* Card modal wiring */
  $$('[data-close-card]').forEach((b) => b.addEventListener('click', closeCardModal));
  $('#cardModal').addEventListener('mousedown', (e) => { if (e.target === e.currentTarget) closeCardModal(); });
  $('#analyticsModal').addEventListener('mousedown', (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
  $$('[data-close-analytics]').forEach((b) => b.addEventListener('click', () => { $('#analyticsModal').hidden = true; }));
  $('#confirmCancel').addEventListener('click', () => closeConfirm(false));
  $('#confirmOk').addEventListener('click', () => closeConfirm(true));
  $('#confirmModal').addEventListener('mousedown', (e) => { if (e.target === e.currentTarget) closeConfirm(false); });

  $('#fBlocked').addEventListener('change', (e) => { $('#fBlockedWrap').hidden = !e.target.checked; if (e.target.checked) $('#fBlockerReason').focus(); });
  $('#fDue').addEventListener('change', renderDueBadge);
  $('#btnDeleteCard').addEventListener('click', async () => { if (editingCardId) await deleteCard(editingCardId); });
  $('#cardForm').addEventListener('submit', saveCardFromForm);

  $('#btnAddMember').addEventListener('click', () => {
    const name = $('#fNewMember').value.trim();
    if (!name) return;
    if (!state.members.includes(name)) state.members.push(name);
    if (!draft.assignees.includes(name)) draft.assignees.push(name);
    save();
    $('#fNewMember').value = '';
    renderDraftAssignees(); populateFilterOptions();
    toast(`Team member “${name}” added.`);
  });
  $('#btnAddLabel').addEventListener('click', () => {
    const name = $('#fNewLabel').value.trim();
    if (!name) return;
    if (!draft.labels.includes(name)) draft.labels.push(name);
    $('#fNewLabel').value = '';
    renderDraftLabels();
  });
  const addSubtask = () => {
    const v = $('#fNewSubtask').value.trim();
    if (!v) return;
    draft.checklist.push({ id: uid('sub'), text: v, done: false });
    $('#fNewSubtask').value = '';
    renderDraftChecklist();
    $('#fNewSubtask').focus();
  };
  $('#btnAddSubtask').addEventListener('click', addSubtask);
  $('#fNewSubtask').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSubtask(); } });
  $('#btnAddLink').addEventListener('click', () => {
    const url = $('#fLinkUrl').value.trim();
    if (!url) { toast('Paste a URL or file link first.', 'warn'); $('#fLinkUrl').focus(); return; }
    draft.links.push({ id: uid('lnk'), url, label: $('#fLinkLabel').value.trim() || url });
    $('#fLinkUrl').value = ''; $('#fLinkLabel').value = '';
    renderDraftLinks();
  });
  const addComment = () => {
    const text = $('#fCommentText').value.trim();
    if (!text) return;
    const author = $('#fCommentAuthor').value.trim() || 'Anonymous';
    draft.comments.push({ id: uid('cmt'), author, text, at: new Date().toISOString() });
    logActivity(draft, `Commented (${author})`);
    $('#fCommentText').value = '';
    renderDraftComments(); renderDraftActivity();
  };
  $('#btnAddComment').addEventListener('click', addComment);
  $('#fCommentText').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addComment(); } });

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || (document.activeElement && document.activeElement.isContentEditable);
    if (e.key === 'Escape') {
      if (!$('#confirmModal').hidden) closeConfirm(false);
      else if (!$('#cardModal').hidden) closeCardModal();
      else if (!$('#analyticsModal').hidden) $('#analyticsModal').hidden = true;
      return;
    }
    if (e.key === '/' && !typing) { e.preventDefault(); $('#filterSearch').focus(); }
  });
}

/* ---------------- Init ---------------- */
function init() {
  loadState();
  recordTodaySnapshot();
  save();
  bindEvents();
  syncShelfControls();
  populateFilterOptions();
  renderBoard();
}
document.addEventListener('DOMContentLoaded', init);
