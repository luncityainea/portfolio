/**
 * Markdown rendering shared by the public site and the admin editor.
 *
 * Libraries are loaded on demand from a CDN. If the CDN is unavailable, a
 * deliberately small fallback renderer keeps the demo content readable.
 */
import { escapeHtml } from "./utils.js";

const CDN = {
  marked: "https://cdn.jsdelivr.net/npm/marked@12.0.2/lib/marked.esm.js",
  hljs: "https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.9.0/es/highlight.min.js",
  purify: "https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.es.mjs",
};

let libsPromise = null;

const LIBRARY_TIMEOUT = 1500;
const EMPTY_LIBS = { marked: null, hljs: null, DOMPurify: null };

/**
 * Resolve the CDN libraries, but never make a reader wait on a slow or offline
 * CDN: after a short grace period the local fallback renderer takes over.
 * Once the modules do arrive, later renders use them automatically.
 */
function loadLibrariesFast() {
  return Promise.race([
    loadLibraries(),
    new Promise((resolve) => window.setTimeout(() => resolve(EMPTY_LIBS), LIBRARY_TIMEOUT)),
  ]);
}

function loadLibraries() {
  if (!libsPromise) {
    libsPromise = Promise.allSettled([
      import(CDN.marked),
      import(CDN.hljs),
      import(CDN.purify),
    ]).then(([markedResult, hljsResult, purifyResult]) => {
      const libs = { marked: null, hljs: null, DOMPurify: null };
      if (markedResult.status === "fulfilled") {
        const mod = markedResult.value;
        libs.marked = mod.marked || mod.default || mod;
      } else {
        console.warn("[markdown] marked unavailable, using fallback renderer");
      }
      if (hljsResult.status === "fulfilled") {
        const mod = hljsResult.value;
        libs.hljs = mod.default || mod.hljs || mod;
      } else {
        console.warn("[markdown] highlight.js unavailable");
      }
      if (purifyResult.status === "fulfilled") {
        const mod = purifyResult.value;
        libs.DOMPurify = mod.default || mod;
      } else {
        console.warn("[markdown] DOMPurify unavailable");
      }
      return libs;
    });
  }
  return libsPromise;
}

/* -------------------------------------------------------------------------- */
/* Minimal fallback renderer (escapes first, so it is safe)                    */
/* -------------------------------------------------------------------------- */

function inline(text) {
  return text
    .replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
    .replace(
      /\[([^\]]+)\]\((https?:[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
    );
}

function fallbackMarkdown(markdown) {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inCode = false;
  let codeLang = "";
  let codeLines = [];
  let listType = null;
  let paragraph = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push(`<p>${inline(escapeHtml(paragraph.join(" ")))}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };
  const closeBlocks = () => {
    flushParagraph();
    closeList();
  };

  for (const line of lines) {
    const fence = line.match(/^(```|~~~)\s*([\w+-]*)\s*$/);
    if (fence) {
      if (inCode) {
        html.push(
          `<pre><code class="language-${escapeHtml(codeLang)}">${escapeHtml(
            codeLines.join("\n"),
          )}</code></pre>`,
        );
        inCode = false;
        codeLang = "";
        codeLines = [];
      } else {
        closeBlocks();
        inCode = true;
        codeLang = fence[2] || "";
      }
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (!line.trim()) {
      closeBlocks();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      closeBlocks();
      const level = Math.min(heading[1].length + 1, 6);
      html.push(`<h${level}>${inline(escapeHtml(heading[2]))}</h${level}>`);
      continue;
    }

    if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
      closeBlocks();
      html.push("<hr>");
      continue;
    }

    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      closeBlocks();
      html.push(`<blockquote><p>${inline(escapeHtml(quote[1]))}</p></blockquote>`);
      continue;
    }

    const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (unordered || ordered) {
      flushParagraph();
      const type = unordered ? "ul" : "ol";
      if (listType !== type) {
        closeList();
        html.push(`<${type}>`);
        listType = type;
      }
      html.push(`<li>${inline(escapeHtml((unordered || ordered)[1]))}</li>`);
      continue;
    }

    paragraph.push(line.trim());
  }

  if (inCode) {
    html.push(
      `<pre><code class="language-${escapeHtml(codeLang)}">${escapeHtml(
        codeLines.join("\n"),
      )}</code></pre>`,
    );
  }
  closeBlocks();
  return html.join("\n");
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

export async function renderMarkdown(markdown) {
  const libs = await loadLibrariesFast();

  // Never render marked output without the sanitizer: if DOMPurify fails to
  // load, fall back to the escaping renderer instead of trusting the Markdown.
  if (!libs.marked || !libs.DOMPurify) return fallbackMarkdown(markdown);

  let html = libs.marked.parse(markdown, { gfm: true, breaks: false });
  if (typeof html !== "string") html = String(html);

  html = libs.DOMPurify.sanitize(html, {
    ADD_ATTR: ["target", "rel", "loading", "decoding"],
  });

  return html;
}

const COPY_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
const CHECK_ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 6-11 11-5-5"/></svg>';

function copyLabel(button, copied) {
  button.innerHTML = copied ? `${CHECK_ICON} Copied` : `${COPY_ICON} Copy`;
  button.classList.toggle("is-copied", copied);
}

/**
 * Post-process rendered HTML: syntax highlight, wrap code blocks with a copy
 * button, make tables scrollable, and harden external links.
 */
export async function enhanceContent(container) {
  if (!container) return;
  const libs = await loadLibrariesFast();

  // Tables need a scroll container on narrow screens.
  container.querySelectorAll("table").forEach((table) => {
    if (table.parentElement?.classList.contains("table-wrap")) return;
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    table.replaceWith(wrap);
    wrap.append(table);
  });

  container.querySelectorAll("pre").forEach((pre) => {
    if (pre.parentElement?.classList.contains("code-block")) return;

    const code = pre.querySelector("code");
    if (!code) return;

    const languageClass = [...code.classList].find((name) =>
      name.startsWith("language-"),
    );
    const language = languageClass ? languageClass.replace("language-", "") : "";

    if (libs.hljs?.highlightElement) {
      try {
        if (language && libs.hljs.getLanguage?.(language)) {
          code.classList.add(`language-${language}`);
        }
        libs.hljs.highlightElement(code);
      } catch (error) {
        console.warn("[markdown] Highlight failed:", error);
      }
    }

    const block = document.createElement("div");
    block.className = "code-block";

    const head = document.createElement("div");
    head.className = "code-head";

    const label = document.createElement("span");
    label.className = "code-lang";
    label.textContent = language || "code";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    copyLabel(button, false);

    button.addEventListener("click", async () => {
      const text = code.innerText;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const area = document.createElement("textarea");
          area.value = text;
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.append(area);
          area.select();
          document.execCommand("copy");
          area.remove();
        }
        copyLabel(button, true);
        window.setTimeout(() => copyLabel(button, false), 1600);
      } catch (error) {
        console.warn("[markdown] Copy failed:", error);
      }
    });

    head.append(label, button);
    pre.replaceWith(block);
    block.append(head, pre);
  });

  container.querySelectorAll("img").forEach((img) => {
    img.loading = "lazy";
    img.decoding = "async";
  });

  container.querySelectorAll("a[href]").forEach((link) => {
    const href = link.getAttribute("href") || "";
    if (/^https?:\/\//i.test(href)) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  });
}

/** Render + enhance in one call. */
export async function mountMarkdown(markdown, container) {
  container.innerHTML = await renderMarkdown(markdown);
  await enhanceContent(container);
  return container;
}
