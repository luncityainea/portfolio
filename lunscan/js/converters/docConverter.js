/* LunScan document converter — mammoth (DOCX), pdf.js (PDF parse/raster),
   pdf-lib (merge + text PDFs), Tesseract (OCR), html2pdf (styled HTML -> PDF),
   docx (DOCX generation). Every entry point returns a Blob. */
(function (global) {
  'use strict';

  /* ---------- pdf.js setup ---------- */
  if (global.pdfjsLib && !global.pdfjsLib._lunscanWorkerSet) {
    global.pdfjsLib.GlobalWorkerOptions.workerSrc =
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    global.pdfjsLib._lunscanWorkerSet = true;
  }

  function requireLib(name, globalName) {
    if (!global[globalName]) {
      throw new Error(name + ' failed to load — check your connection, then reload LunScan.');
    }
    return global[globalName];
  }

  function pageDims(opts) {
    // html2pdf / jsPDF units are mm here.
    var dims = (opts && opts.pageSize === 'letter') ? [215.9, 279.4] : [210, 297];
    if (opts && opts.landscape) dims.reverse();
    return { w: dims[0], h: dims[1] };
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- tiny Markdown -> HTML (headings, emphasis, code, lists, links) ---------- */
  function markdownToHtml(md) {
    var lines = String(md).replace(/\r\n/g, '\n').split('\n');
    var html = '', inList = false, inCode = false, codeBuf = [];
    function inline(s) {
      return escapeHtml(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    }
    function closeList() { if (inList) { html += '</ul>'; inList = false; } }
    lines.forEach(function (line) {
      if (/^```/.test(line)) {
        if (inCode) { html += '<pre><code>' + escapeHtml(codeBuf.join('\n')) + '</code></pre>'; codeBuf = []; inCode = false; }
        else { closeList(); inCode = true; }
        return;
      }
      if (inCode) { codeBuf.push(line); return; }
      var h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) { closeList(); html += '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>'; return; }
      var li = line.match(/^\s*[-*+]\s+(.*)$/);
      if (li) { if (!inList) { html += '<ul>'; inList = true; } html += '<li>' + inline(li[1]) + '</li>'; return; }
      closeList();
      if (line.trim()) html += '<p>' + inline(line) + '</p>';
    });
    closeList();
    if (inCode) html += '<pre><code>' + escapeHtml(codeBuf.join('\n')) + '</code></pre>';
    return html;
  }

  function stripMarkdown(md) {
    return String(md)
      .replace(/^#{1,6}\s+/gm, '')
      .replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*\n]+)\*/g, '$1')
      .replace(/`{1,3}/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^\s*[-*+]\s+/gm, '• ');
  }

  function textToHtml(text) {
    return String(text).split(/\n{2,}/).map(function (para) {
      return para.trim() ? '<p>' + escapeHtml(para.trim()).replace(/\n/g, '<br>') + '</p>' : '';
    }).join('');
  }

  /* ---------- html2pdf with a pdf-lib text fallback ---------- */
  function htmlToPdf(html, opts) {
    opts = opts || {};
    var dims = pageDims(opts);
    var stage = document.getElementById('printStage');
    if (!stage) return Promise.reject(new Error('Print stage missing.'));
    stage.innerHTML = '';
    var page = document.createElement('div');
    page.className = 'print-page';
    page.style.width = dims.w + 'mm';
    // No min-height: forcing a full-page box plus pdf margins overflows
    // short documents onto a phantom second page.
    page.innerHTML = (opts.title ? '<h1>' + escapeHtml(opts.title) + '</h1>' : '') + html;
    stage.appendChild(page);

    var cleanup = function () { stage.innerHTML = ''; };

    if (global.html2pdf) {
      var pdfOpts = {
        margin: [12, 12, 12, 12],
        filename: opts.filename || 'lunscan-output.pdf',
        image: { type: 'jpeg', quality: 0.96 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: {
          unit: 'mm',
          format: opts.pageSize === 'letter' ? 'letter' : 'a4',
          orientation: opts.landscape ? 'landscape' : 'portrait'
        },
        pagebreak: { mode: ['css', 'legacy'] }
      };
      return global.html2pdf().set(pdfOpts).from(page).outputPdf('blob')
        .then(function (blob) { cleanup(); return blob; })
        .catch(function (err) { cleanup(); return textFallbackPdf(page.innerText || '', opts); });
    }
    var text = page.innerText || '';
    cleanup();
    return textFallbackPdf(text, opts);
  }

  /** Plain wrapped-text PDF via pdf-lib — used when html2pdf is unavailable. */
  function textFallbackPdf(text, opts) {
    if (!global.PDFLib) return Promise.reject(new Error('PDF library failed to load.'));
    var sizePt = global.LunScanImage ? global.LunScanImage.pageSize(opts) : [595.28, 841.89];
    return global.PDFLib.PDFDocument.create().then(function (pdfDoc) {
      var fontPromise = pdfDoc.embedFont(global.PDFLib.StandardFonts.Helvetica);
      return fontPromise.then(function (font) {
        var pw = sizePt[0], ph = sizePt[1], margin = 48, y = ph - margin, maxW = pw - margin * 2;
        var page = pdfDoc.addPage([pw, ph]);
        function wrap(line) {
          var words = String(line).split(/\s+/), cur = '';
          words.forEach(function (word) {
            var trial = cur ? cur + ' ' + word : word;
            if (font.widthOfTextAtSize(trial, 11) > maxW && cur) { emit(cur); cur = word; }
            else cur = trial;
          });
          emit(cur);
        }
        function emit(line) {
          if (y < margin + 14) { page = pdfDoc.addPage([pw, ph]); y = ph - margin; }
          page.drawText(line, { x: margin, y: y, size: 11, font: font, color: global.PDFLib.rgb(0.08, 0.08, 0.08) });
          y -= 15;
        }
        String(text || '').split('\n').forEach(function (line) {
          if (line.trim() === '') { y -= 8; if (y < margin) { page = pdfDoc.addPage([pw, ph]); y = ph - margin; } }
          else wrap(line);
        });
        return pdfDoc.save();
      }).then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); });
    });
  }

  /* ---------- DOCX out via the `docx` library ---------- */
  function paragraphsFromText(text) {
    var D = requireLib('DOCX writer', 'docx');
    var out = [];
    String(text || '').split(/\n{2,}/).forEach(function (block) {
      block.split('\n').forEach(function (line) {
        out.push(new D.Paragraph({
          children: [new D.TextRun({ text: line, size: 22 })],
          spacing: { after: 120 }
        }));
      });
    });
    return out.length ? out : [new D.Paragraph({ children: [new D.TextRun('')] })];
  }

  function textToDocxBlob(text, title) {
    var D = requireLib('DOCX writer', 'docx');
    var children = [];
    if (title) {
      children.push(new D.Paragraph({
        children: [new D.TextRun({ text: title, bold: true, size: 36 })],
        spacing: { after: 240 }, heading: D.HeadingLevel.HEADING_1
      }));
    }
    children = children.concat(paragraphsFromText(text));
    var doc = new D.Document({ sections: [{ children: children }] });
    return D.Packer.toBlob(doc);
  }

  /* ---------- pdf.js helpers ---------- */
  function loadPdf(file) {
    var pdfjs = requireLib('PDF reader', 'pdfjsLib');
    return file.arrayBuffer().then(function (buf) {
      return pdfjs.getDocument({ data: buf }).promise;
    });
  }

  function pageText(page) {
    return page.getTextContent().then(function (content) {
      var lines = [], lastY = null;
      content.items.forEach(function (item) {
        var y = item.transform ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) lines.push('\n');
        lines.push(item.str + (item.hasEOL ? '\n' : ' '));
        lastY = y;
      });
      return lines.join('').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    });
  }

  function renderPageToCanvas(page, format, opts) {
    var scale = opts && opts.scale === 0.5 ? 1.1 : 2.2;
    var viewport = page.getViewport({ scale: scale });
    var canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    return page.render({ canvasContext: ctx, viewport: viewport }).promise.then(function () {
      if (opts && opts.bwPhotocopy) global.LunScanImage.applyBwPhotocopy(canvas);
      return canvas;
    });
  }

  global.LunScanDoc = {
    markdownToHtml: markdownToHtml,
    stripMarkdown: stripMarkdown,
    escapeHtml: escapeHtml,
    textFallbackPdf: textFallbackPdf,

    /* DOCX -> HTML / text */
    docxToHtml: function (file) {
      var mammoth = requireLib('DOCX reader', 'mammoth');
      return file.arrayBuffer().then(function (buf) {
        return mammoth.convertToHtml({ arrayBuffer: buf });
      }).then(function (r) { return r.value; });
    },
    docxToText: function (file) {
      var mammoth = requireLib('DOCX reader', 'mammoth');
      return file.arrayBuffer().then(function (buf) {
        return mammoth.extractRawText({ arrayBuffer: buf });
      }).then(function (r) { return r.value; });
    },

    /** HTML (styled print layout) -> PDF blob. */
    htmlToPdf: htmlToPdf,

    /** Markdown file -> PDF blob. */
    markdownFileToPdf: function (file, opts, title) {
      return file.text().then(function (text) {
        return htmlToPdf(markdownToHtml(text), Object.assign({}, opts, { title: title }));
      });
    },

    /** Plain text file -> PDF blob. */
    textFileToPdf: function (file, opts, title) {
      return file.text().then(function (text) {
        return htmlToPdf(textToHtml(text), Object.assign({}, opts, { title: title }));
      });
    },

    /** Markdown/text -> .docx blob. */
    textToDocx: function (text, title) { return Promise.resolve(textToDocxBlob(text, title)); },

    fileTextToDocx: function (file, title) {
      var isMd = /\.(md|markdown)$/i.test(file.name);
      return file.text().then(function (text) {
        return textToDocxBlob(isMd ? stripMarkdown(text) : text, title);
      });
    },

    /**
     * PDF -> text. Extracts embedded text per page; when opts.ocr is on and a
     * page has little/no embedded text, that page is rasterised and OCR'd.
     * opts.onProgress(0-100), opts.ocr, opts.cancelled() -> bool
     */
    pdfToText: function (file, opts) {
      opts = opts || {};
      return loadPdf(file).then(function (pdf) {
        var pagesText = [], chain = Promise.resolve();
        var total = pdf.numPages;
        for (var p = 1; p <= total; p++) {
          (function (pageNum) {
            chain = chain.then(function () {
              if (opts.cancelled && opts.cancelled()) throw new Error('__cancelled__');
              return pdf.getPage(pageNum).then(function (page) {
                return pageText(page).then(function (text) {
                  var needsOcr = opts.ocr && text.replace(/\s/g, '').length < 24;
                  if (!needsOcr) { pagesText.push(text); return null; }
                  return renderPageToCanvas(page, 'png', {})
                    .then(function (canvas) { return global.LunScanImage.canvasToBlob(canvas, 'image/png'); })
                    .then(function (blob) {
                      return global.LunScanImage.ocrImageBlob(blob, function (pct) {
                        if (opts.onProgress) opts.onProgress(Math.round(((pageNum - 1) + pct / 100) / total * 100));
                      });
                    })
                    .then(function (ocrText) { pagesText.push((ocrText || '').trim()); });
                });
              });
            });
          })(p);
        }
        return chain.then(function () {
          if (opts.onProgress) opts.onProgress(100);
          return pagesText.map(function (t, i) { return '— Page ' + (i + 1) + ' —\n' + t; }).join('\n\n');
        });
      });
    },

    /** PDF -> DOCX (text layer, or OCR for scanned pages). */
    pdfToDocx: function (file, opts, title) {
      opts = opts || {};
      return global.LunScanDoc.pdfToText(file, opts)
        .then(function (text) { return textToDocxBlob(text, title); });
    },

    /** Image -> DOCX/TXT via OCR (thin wrapper over the image module). */
    imageToOcrText: function (file, onProgress) {
      return global.LunScanImage.ocrImageBlob(file, onProgress);
    },

    /** Merge several PDFs into one with pdf-lib. */
    mergePdfs: function (files, opts) {
      if (!global.PDFLib) return Promise.reject(new Error('PDF library failed to load.'));
      opts = opts || {};
      var PDFDocument = global.PDFLib.PDFDocument;
      var PDFLibDoc = global.PDFLib;
      return PDFDocument.create().then(function (merged) {
        var chain = Promise.resolve();
        files.forEach(function (file) {
          chain = chain.then(function () {
            if (/\.(png|jpe?g|webp|bmp|ico)$/i.test(file.name) || (file.type || '').indexOf('image/') === 0) {
              return global.LunScanImage.imagesToPdfInto(merged, [file], opts);
            }
            return file.arrayBuffer().then(function (buf) {
              return PDFLibDoc.PDFDocument.load(buf, { ignoreEncryption: true });
            }).then(function (src) {
              return merged.copyPages(src, src.getPageIndices());
            }).then(function (pages) {
              pages.forEach(function (pg) { merged.addPage(pg); });
            });
          });
        });
        return chain.then(function () { return merged.save(); })
          .then(function (bytes) { return new Blob([bytes], { type: 'application/pdf' }); });
      });
    },

    /**
     * PDF pages -> raster images. Returns [{blob, page}] for png/jpeg/webp/bmp/ico.
     * opts: {bwPhotocopy, scale, onProgress, cancelled}
     */
    pdfToImages: function (file, format, opts) {
      opts = opts || {};
      format = (format === 'jpg') ? 'jpeg' : format;
      return loadPdf(file).then(function (pdf) {
        var out = [], chain = Promise.resolve(), total = pdf.numPages;
        for (var p = 1; p <= total; p++) {
          (function (pageNum) {
            chain = chain.then(function () {
              if (opts.cancelled && opts.cancelled()) throw new Error('__cancelled__');
              return pdf.getPage(pageNum).then(function (page) {
                return renderPageToCanvas(page, format, opts).then(function (canvas) {
                  var promise;
                  if (format === 'bmp') promise = Promise.resolve(global.LunScanImage.canvasToBmpBlob(canvas));
                  else if (format === 'ico') {
                    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
                    c.getContext('2d').drawImage(canvas, 0, 0, 64, 64);
                    promise = global.LunScanImage.canvasToBlob(c, 'image/png')
                      .then(function (b) { return global.LunScanImage.pngBlobToIco(b); });
                  } else if (format === 'jpeg') {
                    var flat = document.createElement('canvas');
                    flat.width = canvas.width; flat.height = canvas.height;
                    var fx = flat.getContext('2d');
                    fx.fillStyle = '#ffffff'; fx.fillRect(0, 0, flat.width, flat.height);
                    fx.drawImage(canvas, 0, 0);
                    promise = global.LunScanImage.canvasToBlob(flat, 'image/jpeg', opts.quality != null ? opts.quality : 0.92);
                  } else {
                    promise = global.LunScanImage.canvasToBlob(canvas, 'image/' + format, opts.quality);
                  }
                  return promise.then(function (blob) {
                    out.push({ blob: blob, page: pageNum, total: total });
                    if (opts.onProgress) opts.onProgress(Math.round(pageNum / total * 100));
                  });
                });
              });
            });
          })(p);
        }
        return chain.then(function () { return out; });
      });
    }
  };
})(window);
