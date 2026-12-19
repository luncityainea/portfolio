/**
 * Inline SVG glyphs used by the desktop shell. Everything inherits
 * currentColor so app tiles can tint them from CSS.
 */
const svg = (body, viewBox = "0 0 24 24", extra = "") =>
  `<svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const icons = {
  /* Applications -------------------------------------------------------- */
  about: svg(
    '<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20.5c.6-3.5 3.4-5.5 7.5-5.5s6.9 2 7.5 5.5"/>',
  ),
  explorer: svg(
    '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l1.7 2H18a2 2 0 0 1 2 2v8.5a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 3 17.5v-10Z" fill="currentColor" stroke="none"/><path d="M3 9.5h18" opacity=".35"/>',
  ),
  vscode: svg(
    '<path d="M4 6.2 15.5 2v20L4 17.8V6.2Z" fill="currentColor" opacity=".9" stroke="none"/><path d="m8.5 9 4 3-4 3" stroke="#0b1220" stroke-width="2"/><path d="M17 4.5 21 7v10l-4 2.5" stroke="currentColor" stroke-width="2.2"/>',
  ),
  blog: svg(
    '<path d="M5 5.5h14v13H5z" rx="2"/><path d="M8 9h8M8 12.5h8M8 16h5"/>',
  ),
  terminal: svg(
    '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m7 9 3 3-3 3M12.5 15H17"/>',
  ),
  resume: svg(
    '<path d="M6 3.5h8l4 4v13H6v-17Z"/><path d="M14 3.5v4h4M9 12h6M9 15.5h6M9 8.5h2"/>',
  ),
  books: svg(
    '<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h5v18H7a2.5 2.5 0 0 1-2.5-2.5v-13Z"/><path d="M12 3h5a2.5 2.5 0 0 1 2.5 2.5v13A2.5 2.5 0 0 1 17 21h-5"/>',
  ),
  github: svg(
    '<path d="M12 2.6a9.4 9.4 0 0 0-3 18.3c.5.1.7-.2.7-.5v-1.8c-2.6.6-3.1-1.1-3.1-1.1-.4-1-1-1.4-1-1.4-.9-.6.1-.6.1-.6.9.1 1.4 1 1.4 1 .8 1.4 2.2 1 2.7.8.1-.6.3-1 .6-1.3-2.1-.2-4.3-1-4.3-4.6 0-1 .4-1.9 1-2.5-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.6 1a9 9 0 0 1 4.7 0c1.8-1.3 2.6-1 2.6-1 .5 1.4.2 2.4.1 2.7.6.6 1 1.5 1 2.5 0 3.6-2.2 4.4-4.3 4.6.3.3.6.9.6 1.8v2.6c0 .3.2.6.7.5A9.4 9.4 0 0 0 12 2.6Z" fill="currentColor" stroke="none"/>',
  ),
  linkedin: svg(
    '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M7.5 10v6.5M7.5 7.4v.1M11.5 16.5V10m0 2.4c.5-1.5 1.6-2.4 3.1-2.4 1.9 0 2.9 1.2 2.9 3.4v3.1" stroke-width="2"/>',
  ),
  contact: svg(
    '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  ),
  typing: svg(
    '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M6 9h.01M9.5 9h.01M13 9h.01M16.5 9h.01M6 12h.01M9.5 12h.01M13 12h.01M16.5 12h.01M8 15.2h8"/>',
  ),
  kanban: svg(
    '<rect x="3" y="4" width="5.5" height="16" rx="1.2"/><rect x="9.25" y="4" width="5.5" height="11" rx="1.2"/><rect x="15.5" y="4" width="5.5" height="14" rx="1.2"/><path d="M4.5 7.5h2.5M10.75 7.5h2.5M17 7.5h2.5" stroke-width="1.4"/>',
  ),
  scan: svg(
    '<path d="M7 3h7l3 3v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v3h3"/><path d="M8 12h8M8 15.5h5" stroke-linecap="round"/>',
  ),
  snake: svg(
    '<path d="M7 7h7a3 3 0 1 1 0 6H9a2 2 0 1 0 0 4h7"/><path d="M6 7h2M15 17h2" stroke-linecap="round"/><circle cx="16.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
  ),

  /* System -------------------------------------------------------------- */
  start: svg(
    '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1" fill="currentColor" stroke="none"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1" fill="currentColor" stroke="none"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1" fill="currentColor" stroke="none"/><rect x="13" y="13" width="7.5" height="7.5" rx="1" fill="currentColor" stroke="none"/>',
    "0 0 24 24",
  ),
  search: svg('<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>'),
  wifi: svg(
    '<path d="M3.2 8.3a14.2 14.2 0 0 1 17.6 0"/><path d="M6.3 11.5a9.6 9.6 0 0 1 11.4 0"/><path d="M9.4 14.7a4.9 4.9 0 0 1 5.2 0"/><circle cx="12" cy="18.2" r="1.3" fill="currentColor" stroke="none"/>',
  ),
  wifiOff: svg(
    '<path d="M3.2 8.3a14.2 14.2 0 0 1 6.1-2.6M14.7 5.7a14.2 14.2 0 0 1 6.1 2.6"/><path d="M6.3 11.5a9.6 9.6 0 0 1 3.7-1.7M14 9.8a9.6 9.6 0 0 1 3.7 1.7"/><path d="M9.4 14.7a4.9 4.9 0 0 1 2.1-.7M12.5 14a4.9 4.9 0 0 1 2.1.7"/><circle cx="12" cy="18.2" r="1.3" fill="currentColor" stroke="none"/><path d="m3.5 3.5 17 17" stroke-width="2.2"/>',
  ),
  volume: svg(
    '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z" fill="currentColor" stroke="none"/><path d="M15 9a4.2 4.2 0 0 1 0 6M17.8 6.5a8 8 0 0 1 0 11"/>',
  ),
  volumeOff: svg(
    '<path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4v-5Z" fill="currentColor" stroke="none"/><path d="m15.5 9.5 5 5m0-5-5 5" stroke-width="2"/>',
  ),
  battery: svg(
    '<rect x="2.5" y="8" width="17" height="8" rx="2"/><path d="M21.5 10.5v3" stroke-width="2.4"/><rect x="4.5" y="10" width="10.5" height="4" rx="1" fill="currentColor" stroke="none"/>',
  ),
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>',
  ),
  moon: svg('<path d="M20.2 14.3A8.5 8.5 0 0 1 9.7 3.8 8.5 8.5 0 1 0 20.2 14.3Z"/>'),
  chevronUp: svg('<path d="m6 15 6-6 6 6"/>'),
  chevronDown: svg('<path d="m6 9 6 6 6-6"/>'),
  settings: svg(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/>',
  ),
  bluetooth: svg('<path d="m8 7 8 10V7L8 17l8-10" /><path d="M8 7l8 10" opacity="0"/>'),

  /* Window controls ----------------------------------------------------- */
  minimize: svg('<path d="M5 12h14"/>', "0 0 24 24", 'stroke-width="1.6"'),
  maximize: svg('<rect x="5" y="5" width="14" height="14" rx="1"/>', "0 0 24 24", 'stroke-width="1.6"'),
  restore: svg(
    '<path d="M8 8V6.5A1.5 1.5 0 0 1 9.5 5h9A1.5 1.5 0 0 1 20 6.5v9a1.5 1.5 0 0 1-1.5 1.5H17"/><rect x="4" y="9" width="11" height="11" rx="1.5"/>',
    "0 0 24 24",
    'stroke-width="1.6"',
  ),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>', "0 0 24 24", 'stroke-width="1.6"'),

  /* Misc ---------------------------------------------------------------- */
  back: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
  forward: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  refresh: svg('<path d="M20 7v5h-5"/><path d="M19 12a7 7 0 1 1-2-5"/>'),
  link: svg(
    '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7L13 18"/>',
  ),
  external: svg('<path d="M7 17 17 7"/><path d="M8 7h9v9"/>'),
  download: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  check: svg('<path d="m20 6-11 11-5-5"/>'),
  arrowLeft: svg('<path d="M19 12H5M11 18l-6-6 6-6"/>'),
  arrowRight: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  star: svg(
    '<path d="m12 3 2.7 5.7 6.3.9-4.5 4.4 1 6.2-5.5-3-5.5 3 1-6.2L3 9.6l6.3-.9L12 3Z"/>',
  ),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  folder: svg(
    '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l1.7 2H18a2 2 0 0 1 2 2v8.5a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 3 17.5v-10Z" fill="currentColor" stroke="none"/>',
  ),
  file: svg('<path d="M6 3.5h8l4 4v13H6v-17Z"/><path d="M14 3.5v4h4"/>'),
  code: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>'),
  terminalFile: svg('<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m7 9 3 3-3 3"/>'),
  markdown: svg(
    '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 15V9l2.5 3L11 9v6M14.5 9v5m0 0-2-2m2 2 2-2"/>',
  ),
  grid: svg(
    '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  ),
  list: svg('<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01" stroke-width="2.4"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  pin: svg(
    '<path d="M12 21s-6.3-5.4-6.3-10A6.3 6.3 0 0 1 18.3 11c0 4.6-6.3 10-6.3 10Z"/><circle cx="12" cy="11" r="2.3"/>',
  ),
  warning: svg('<path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5M12 17h.01"/>'),
  sparkles: svg(
    '<path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z"/><path d="m18.5 14 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>',
  ),
  user: svg('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20.5c.6-3.5 3.4-5.5 7.5-5.5s6.9 2 7.5 5.5"/>'),
  shield: svg(
    '<path d="M12 3 4.5 6v5.5c0 4.4 3.2 7.9 7.5 9.5 4.3-1.6 7.5-5.1 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  ),
  cpu: svg(
    '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9.5 9.5h5v5h-5z" opacity=".45"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  ),
};

export function icon(name) {
  return icons[name] || icons.file;
}
