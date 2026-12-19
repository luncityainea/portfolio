/* LunScan app controller — hardware UI state, power/standby, tray I/O,
   LCD + LED + needle meter, conversion routing, output slot, ZIP bundling. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var Sound = window.LunScanSound;

  var els = {
    body: document.body,
    power: $('powerSwitch'),
    lcdText: $('lcdText'), lcdSub: $('lcdSub'),
    ledPower: $('ledPower'), ledProc: $('ledProc'), ledDone: $('ledDone'), ledError: $('ledError'),
    needle: $('needle'), progressSr: $('progressSr'),
    dropZone: $('dropZone'), fileInput: $('fileInput'),
    pendingList: $('pendingList'), trayEmpty: $('trayEmpty'), trayMeta: $('trayMeta'),
    clearTrayBtn: $('clearTrayBtn'),
    formatBank: $('formatBank'), formatHint: $('formatHint'),
    toggleBW: $('toggleBW'), toggleMerge: $('toggleMerge'), toggleLandscape: $('toggleLandscape'),
    toggleLetter: $('toggleLetter'), toggleOCR: $('toggleOCR'), toggleAudio: $('toggleAudio'),
    quality: $('qualityRange'), qualityOut: $('qualityOut'),
    convertBtn: $('convertBtn'), convertHint: $('convertHint'),
    outputList: $('outputList'), outputEmpty: $('outputEmpty'),
    bundleBtn: $('bundleBtn'), clearOutputsBtn: $('clearOutputsBtn')
  };

  var state = {
    power: true,
    converting: false,
    cancelled: false,
    scale: 1,
    selectedFormat: null,
    files: [],    // {id, file, kind, thumbUrl}
    outputs: []   // {id, name, blob, url, format}
  };
  var uid = 1;

  /* ---------------- helpers ---------------- */
  function fmtBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function baseName(name) { return name.replace(/\.[^.]+$/, ''); }
  function extOf(name) { var m = /\.([^.]+)$/.exec(name || ''); return m ? m[1].toLowerCase() : ''; }

  function kindOf(file) {
    var ext = extOf(file.name), type = file.type || '';
    if (type.indexOf('image/') === 0 || ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'ico', 'gif', 'avif'].indexOf(ext) >= 0) return 'image';
    if (ext === 'pdf' || type === 'application/pdf') return 'pdf';
    if (ext === 'docx') return 'docx';
    if (ext === 'json') return 'json';
    if (ext === 'csv' || type === 'text/csv') return 'csv';
    if (ext === 'md' || ext === 'markdown') return 'md';
    if (ext === 'txt' || type.indexOf('text/') === 0) return 'txt';
    return 'unknown';
  }
  var KIND_ICON = { image: '🖼', pdf: '📕', docx: '📘', txt: '📄', md: '📝', json: '🔢', csv: '📊', unknown: '📄' };

  function setLcd(main, sub) {
    if (main) els.lcdText.textContent = main;
    if (sub !== undefined) els.lcdSub.textContent = sub;
  }
  function setLeds(map) {
    els.ledProc.classList.toggle('is-lit', !!map.proc);
    els.ledDone.classList.toggle('is-lit', !!map.done);
    els.ledError.classList.toggle('is-lit', !!map.error);
  }
  function setProgress(pct) {
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    els.needle.style.transform = 'rotate(' + (-52 + pct * 1.04) + 'deg)';
    els.progressSr.textContent = 'Progress ' + pct + '%';
    return pct;
  }
  function opts() {
    return {
      quality: Number(els.quality.value) / 100,
      scale: state.scale,
      bwPhotocopy: els.toggleBW.checked,
      landscape: els.toggleLandscape.checked,
      pageSize: els.toggleLetter.checked ? 'letter' : 'a4',
      merge: els.toggleMerge.checked,
      ocr: els.toggleOCR.checked,
      cancelled: function () { return state.cancelled || !state.power; }
    };
  }
  function downloadBlob(blob, name) {
    if (window.saveAs) { window.saveAs(blob, name); return; }
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  /* ---------------- valid formats ---------------- */
  function validFor(kind) {
    var ocr = els.toggleOCR.checked;
    switch (kind) {
      case 'image': {
        var s = ['png', 'jpeg', 'webp', 'bmp', 'ico', 'pdf'];
        if (ocr) s.push('docx', 'txt');
        return s;
      }
      case 'pdf': return ['docx', 'txt', 'png', 'jpeg', 'webp', 'bmp', 'ico'];
      case 'docx': return ['pdf', 'txt'];
      case 'txt': return ['pdf', 'docx'];
      case 'md': return ['pdf', 'docx', 'txt'];
      case 'json': return ['csv'];
      case 'csv': return ['json'];
      default: return [];
    }
  }

  function computeValidFormats() {
    var set = {};
    state.files.forEach(function (entry) {
      validFor(entry.kind).forEach(function (f) { set[f] = true; });
    });
    // PDF merging: with 2+ pdf/image pages, PDF output is the collated product.
    if (state.files.length > 1 && state.files.every(function (e) { return e.kind === 'pdf' || e.kind === 'image'; })) {
      set.pdf = true;
    }
    return set;
  }

  function refreshFormats() {
    var valid = computeValidFormats();
    var anyValid = Object.keys(valid).length > 0;
    var buttons = els.formatBank.querySelectorAll('.fmt-btn');
    buttons.forEach(function (btn) {
      var f = btn.getAttribute('data-format');
      btn.disabled = !anyValid || !valid[f] || !state.power || state.converting;
      btn.setAttribute('aria-checked', state.selectedFormat === f ? 'true' : 'false');
      btn.classList.toggle('is-selected', state.selectedFormat === f);
    });
    if (state.selectedFormat && !valid[state.selectedFormat]) state.selectedFormat = null;
    if (!state.selectedFormat && anyValid) {
      var order = ['pdf', 'docx', 'png', 'jpeg', 'webp', 'txt', 'csv', 'json', 'bmp', 'ico'];
      for (var i = 0; i < order.length; i++) {
        if (valid[order[i]]) { state.selectedFormat = order[i]; break; }
      }
      // Re-apply selection styling after auto-pick.
      buttons.forEach(function (btn) {
        var f = btn.getAttribute('data-format');
        btn.setAttribute('aria-checked', state.selectedFormat === f ? 'true' : 'false');
        btn.classList.toggle('is-selected', state.selectedFormat === f);
      });
    }
    if (!state.files.length) {
      els.formatHint.textContent = 'Load a page to light up valid outputs.';
    } else if (!anyValid) {
      els.formatHint.textContent = 'Unsupported file type in tray.';
    } else {
      els.formatHint.textContent = 'Lit presets are valid for the loaded pages → ' +
        Object.keys(valid).map(function (f) { return f.toUpperCase(); }).join(' · ');
    }
    refreshConvertBtn();
  }

  function refreshConvertBtn() {
    var ready = state.power && !state.converting && state.files.length > 0 && !!state.selectedFormat;
    els.convertBtn.disabled = !ready;
    if (state.converting) els.convertHint.textContent = 'Scanning… keep this tab open.';
    else if (!state.power) els.convertHint.textContent = 'Machine in standby — flip POWER.';
    else if (!state.files.length) els.convertHint.textContent = 'Feed tray empty.';
    else if (!state.selectedFormat) els.convertHint.textContent = 'Choose an output format preset.';
    else {
      var mergeNote = (state.selectedFormat === 'pdf' && opts().merge && state.files.length > 1) ? ' (merged)' : '';
      els.convertHint.textContent = state.files.length + ' page(s) → ' +
        state.selectedFormat.toUpperCase() + mergeNote + ' · all on-device.';
    }
  }

  /* ---------------- tray / pending files ---------------- */
  function renderPending() {
    els.pendingList.innerHTML = '';
    els.trayEmpty.style.display = state.files.length ? 'none' : '';
    els.trayMeta.textContent = state.files.length
      ? state.files.length + (state.files.length === 1 ? ' SHEET LOADED' : ' SHEETS LOADED')
      : '0 SHEETS LOADED';
    els.clearTrayBtn.disabled = !state.files.length || state.converting;

    state.files.forEach(function (entry) {
      var li = document.createElement('li');
      li.className = 'pending-sheet';
      var icon = document.createElement('span');
      icon.className = 'sheet-icon';
      icon.textContent = KIND_ICON[entry.kind] || '📄';
      var name = document.createElement('span');
      name.className = 'sheet-name'; name.title = entry.file.name;
      name.textContent = entry.file.name;
      var meta = document.createElement('span');
      meta.className = 'sheet-meta';
      meta.textContent = fmtBytes(entry.file.size) + ' · ' + entry.kind.toUpperCase();
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'sheet-remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', 'Remove ' + entry.file.name);
      remove.addEventListener('click', function (ev) {
        ev.stopPropagation();
        Sound.click();
        removeFile(entry.id);
      });
      li.appendChild(icon); li.appendChild(name); li.appendChild(meta); li.appendChild(remove);
      els.pendingList.appendChild(li);
    });
    refreshFormats();
  }

  function addFiles(fileList) {
    var added = 0, skipped = 0;
    Array.prototype.forEach.call(fileList || [], function (file) {
      var dupe = state.files.some(function (e) {
        return e.file.name === file.name && e.file.size === file.size && e.file.lastModified === file.lastModified;
      });
      if (dupe || state.files.length >= 50) { skipped++; return; }
      var kind = kindOf(file);
      state.files.push({
        id: uid++, file: file, kind: kind,
        thumbUrl: kind === 'image' ? URL.createObjectURL(file) : null
      });
      added++;
    });
    renderPending();
    if (added) {
      Sound.toggle();
      setLcd('PAGE(S) LOADED', added + ' IN FEED TRAY · ' + state.files.length + ' TOTAL');
      if (skipped) setLcd('PAGE(S) LOADED', skipped + ' DUPLICATE(S) IGNORED');
    } else if (fileList && fileList.length) {
      setLcd('TRAY UNCHANGED', 'DUPLICATES IGNORED');
    }
  }

  function removeFile(id) {
    var idx = state.files.findIndex(function (e) { return e.id === id; });
    if (idx < 0) return;
    var entry = state.files[idx];
    if (entry.thumbUrl) URL.revokeObjectURL(entry.thumbUrl);
    state.files.splice(idx, 1);
    renderPending();
    if (state.files.length) setLcd('PAGE REMOVED', state.files.length + ' SHEET(S) REMAIN');
    else { setLcd('LUNSCAN READY', '100% LOCAL — OFFLINE SAFE'); setProgress(0); setLeds({}); }
  }

  function clearTray() {
    state.files.forEach(function (e) { if (e.thumbUrl) URL.revokeObjectURL(e.thumbUrl); });
    state.files = [];
    state.selectedFormat = null;
    renderPending();
    setProgress(0); setLeds({});
    setLcd('TRAY CLEARED', '100% LOCAL — OFFLINE SAFE');
  }

  /* ---------------- outputs ---------------- */
  function clearOutputs() {
    state.outputs.forEach(function (o) { URL.revokeObjectURL(o.url); });
    state.outputs = [];
    els.outputList.innerHTML = '';
    els.outputEmpty.style.display = '';
    els.bundleBtn.disabled = true;
    els.clearOutputsBtn.disabled = true;
  }

  function renderOutputs() {
    els.outputList.innerHTML = '';
    els.outputEmpty.style.display = state.outputs.length ? 'none' : '';
    els.bundleBtn.disabled = state.outputs.length < 1;
    els.clearOutputsBtn.disabled = !state.outputs.length;

    state.outputs.forEach(function (out, i) {
      var li = document.createElement('li');
      li.className = 'printed-sheet' + (out.isPhoto ? ' is-photo' : '');
      li.style.animationDelay = (i * 140) + 'ms';

      var thumb = document.createElement('span');
      thumb.className = 'printed-thumb';
      if (out.isPhoto) {
        var img = document.createElement('img');
        img.src = out.url; img.alt = '';
        img.onerror = function () { thumb.textContent = '🖼'; };
        thumb.appendChild(img);
      } else {
        thumb.textContent = out.format === 'pdf' ? '📕' : out.format === 'docx' ? '📘' :
          out.format === 'csv' || out.format === 'json' ? '📊' : '📄';
      }

      var info = document.createElement('span');
      info.className = 'printed-info';
      var nm = document.createElement('span'); nm.className = 'printed-name';
      nm.textContent = out.name; nm.title = out.name;
      var mt = document.createElement('span'); mt.className = 'printed-meta';
      mt.textContent = fmtBytes(out.blob.size);
      var stamp = document.createElement('span'); stamp.className = 'format-stamp';
      stamp.textContent = out.format.toUpperCase();
      info.appendChild(nm); info.appendChild(mt); info.appendChild(stamp);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'collect-btn';
      btn.textContent = 'COLLECT / DOWNLOAD';
      btn.setAttribute('aria-label', 'Download ' + out.name);
      btn.addEventListener('click', function () {
        Sound.click();
        downloadBlob(out.blob, out.name);
      });

      li.appendChild(thumb); li.appendChild(info); li.appendChild(btn);
      els.outputList.appendChild(li);
    });
  }

  function pushOutputs(list) {
    list.forEach(function (o) {
      state.outputs.push({
        id: uid++, name: o.name, blob: o.blob,
        url: URL.createObjectURL(o.blob),
        format: extOf(o.name) || o.format || '',
        isPhoto: ['png', 'jpeg', 'jpg', 'webp', 'bmp', 'ico'].indexOf(extOf(o.name)) >= 0
      });
    });
    renderOutputs();
  }

  /* ---------------- conversion routing ---------------- */
  function extForTarget(target) {
    if (target === 'jpeg') return 'jpg';
    return target;
  }

  function convertOne(entry, target, o, onProgress) {
    var file = entry.file, base = baseName(file.name);
    var cancelled = function () { if (o.cancelled()) throw new Error('__cancelled__'); };

    if (target === 'pdf') {
      if (entry.kind === 'image') {
        return window.LunScanImage.imagesToPdf([file], o)
          .then(function (b) { onProgress(100); return [{ name: base + '.pdf', blob: b }]; });
      }
      if (entry.kind === 'docx') {
        onProgress(20);
        return window.LunScanDoc.docxToHtml(file).then(function (html) {
          onProgress(60);
          return window.LunScanDoc.htmlToPdf(html, Object.assign({}, o, { title: base, filename: base + '.pdf' }));
        }).then(function (b) { onProgress(100); return [{ name: base + '.pdf', blob: b }]; });
      }
      if (entry.kind === 'txt') {
        return window.LunScanDoc.textFileToPdf(file, o, base)
          .then(function (b) { onProgress(100); return [{ name: base + '.pdf', blob: b }]; });
      }
      if (entry.kind === 'md') {
        return window.LunScanDoc.markdownFileToPdf(file, o, base)
          .then(function (b) { onProgress(100); return [{ name: base + '.pdf', blob: b }]; });
      }
      throw new Error(file.name + ' cannot become a PDF on its own (try COLLATE/MERGE).');
    }

    if (['png', 'jpeg', 'webp', 'bmp', 'ico'].indexOf(target) >= 0) {
      if (entry.kind === 'image') {
        return window.LunScanImage.convertImage(file, target, o)
          .then(function (b) { onProgress(100); return [{ name: base + '.' + extForTarget(target), blob: b }]; });
      }
      if (entry.kind === 'pdf') {
        return window.LunScanDoc.pdfToImages(file, target, Object.assign({}, o, { onProgress: onProgress }))
          .then(function (pages) {
            return pages.map(function (p) {
              var suffix = pages.length > 1 ? '-p' + p.page : '';
              return { name: base + suffix + '.' + extForTarget(target), blob: p.blob };
            });
          });
      }
      throw new Error(file.name + ' is not an image or PDF.');
    }

    if (target === 'docx') {
      if (entry.kind === 'pdf') {
        return window.LunScanDoc.pdfToDocx(file, Object.assign({}, o, { onProgress: onProgress }), base)
          .then(function (b) { onProgress(100); return [{ name: base + '.docx', blob: b }]; });
      }
      if (entry.kind === 'txt' || entry.kind === 'md') {
        return window.LunScanDoc.fileTextToDocx(file, base)
          .then(function (b) { onProgress(100); return [{ name: base + '.docx', blob: b }]; });
      }
      if (entry.kind === 'image') {
        return window.LunScanDoc.imageToOcrText(file, onProgress).then(function (text) {
          cancelled();
          return window.LunScanDoc.textToDocx(text, base);
        }).then(function (b) { onProgress(100); return [{ name: base + '.docx', blob: b }]; });
      }
      throw new Error(file.name + ' cannot become a DOCX.');
    }

    if (target === 'txt') {
      var toBlob = function (text) { return new Blob([text], { type: 'text/plain;charset=utf-8' }); };
      if (entry.kind === 'pdf') {
        return window.LunScanDoc.pdfToText(file, Object.assign({}, o, { onProgress: onProgress }))
          .then(function (t) { onProgress(100); return [{ name: base + '.txt', blob: toBlob(t) }]; });
      }
      if (entry.kind === 'docx') {
        return window.LunScanDoc.docxToText(file)
          .then(function (t) { onProgress(100); return [{ name: base + '.txt', blob: toBlob(t) }]; });
      }
      if (entry.kind === 'md') {
        return file.text().then(function (t) { onProgress(100); return [{ name: base + '.txt', blob: toBlob(window.LunScanDoc.stripMarkdown(t)) }]; });
      }
      if (entry.kind === 'image') {
        return window.LunScanDoc.imageToOcrText(file, onProgress)
          .then(function (t) { onProgress(100); return [{ name: base + '.txt', blob: toBlob(t) }]; });
      }
      throw new Error(file.name + ' cannot become TXT.');
    }

    if (target === 'csv') {
      if (entry.kind !== 'json') throw new Error('CSV output needs a JSON page.');
      return window.LunScanData.jsonFileToCsv(file)
        .then(function (b) { onProgress(100); return [{ name: base + '.csv', blob: b }]; });
    }
    if (target === 'json') {
      if (entry.kind !== 'csv') throw new Error('JSON output needs a CSV page.');
      return window.LunScanData.csvFileToJson(file)
        .then(function (b) { onProgress(100); return [{ name: base + '.json', blob: b }]; });
    }
    throw new Error('Unsupported target: ' + target);
  }

  function runConversion() {
    if (state.converting || !state.power || !state.selectedFormat || !state.files.length) return;
    clearOutputs();
    state.converting = true;
    state.cancelled = false;
    var o = opts();
    var target = state.selectedFormat;
    var entries = state.files.slice();
    var total = entries.length;
    var collected = [], errors = [];

    els.dropZone.classList.add('is-scanning');
    setLeds({ proc: true });
    refreshFormats(); refreshConvertBtn();
    els.clearTrayBtn.disabled = true;
    Sound.whirStart();

    // Merged-PDF fast path: every page goes into a single document.
    var mergeable = o.merge && total > 1 && entries.every(function (e) { return e.kind === 'pdf' || e.kind === 'image'; });
    var job;
    if (target === 'pdf' && mergeable) {
      setLcd('COLLATING PAGES…', 'MERGING ' + total + ' INTO ONE PDF');
      job = window.LunScanDoc.mergePdfs(entries.map(function (e) { return e.file; }), o)
        .then(function (blob) {
          setProgress(100);
          return [{ name: 'lunscan-merged.pdf', blob: blob }];
        });
    } else {
      setLcd('SCANNING PAGE 1…', '→ ' + target.toUpperCase() + ' · ' + total + ' PAGE(S)');
      job = entries.reduce(function (chain, entry, idx) {
        return chain.then(function () {
          if (o.cancelled()) throw new Error('__cancelled__');
          setLcd('SCANNING PAGE ' + (idx + 1) + '…', entry.file.name.slice(0, 34));
          var local = function (pct) {
            setProgress((idx / total) * 100 + (pct / 100) * (100 / total));
          };
          return convertOne(entry, target, o, local)
            .then(function (outs) { collected = collected.concat(outs); })
            .catch(function (err) {
              if (err && err.message === '__cancelled__') throw err;
              errors.push(entry.file.name + ': ' + (err && err.message ? err.message : 'conversion failed'));
            });
        });
      }, Promise.resolve()).then(function () { return collected; });
    }

    job.then(function (outs) {
      state.converting = false;
      els.dropZone.classList.remove('is-scanning');
      Sound.whirStop();
      if (outs && outs.length) {
        pushOutputs(outs);
        setProgress(100);
        setLeds({ done: true });
        setLcd('PRINT COMPLETE', outs.length + ' SHEET(S) IN OUTPUT SLOT' +
          (errors.length ? ' · ' + errors.length + ' SKIPPED' : ''));
        if (errors.length) console.warn('[LunScan]', errors);
        // Staggered bell as each sheet slides out (cap the chatter).
        outs.slice(0, 5).forEach(function (_, i) {
          setTimeout(function () { Sound.bell(); }, i * 160);
        });
      } else {
        setLeds({ error: true });
        setProgress(0);
        setLcd('PAPER JAM', (errors[0] || 'NO OUTPUT PRODUCED').slice(0, 38));
      }
    }).catch(function (err) {
      state.converting = false;
      els.dropZone.classList.remove('is-scanning');
      Sound.whirStop();
      if (err && err.message === '__cancelled__') {
        setLeds({});
        setLcd(state.power ? 'SCAN CANCELLED' : 'STANDBY', state.power ? 'TRAY UNCHANGED' : 'FLIP POWER TO WAKE');
        if (!state.power) setProgress(0);
        // Keep any sheets finished before the cancel.
        if (collected.length) { pushOutputs(collected); setLeds({ done: true }); }
      } else {
        setLeds({ error: true });
        setProgress(0);
        setLcd('PAPER JAM', String(err && err.message || err).slice(0, 38));
        console.error('[LunScan]', err);
      }
    }).then(function () {
      refreshFormats(); refreshConvertBtn();
      els.clearTrayBtn.disabled = !state.files.length;
    });
  }

  /* ---------------- ZIP bundle ---------------- */
  function bundleZip() {
    if (!state.outputs.length) return;
    if (!window.JSZip) { setLcd('ZIP UNAVAILABLE', 'LIBRARY FAILED TO LOAD'); setLeds({ error: true }); return; }
    Sound.click();
    setLcd('BUNDLING PRINTS…', state.outputs.length + ' SHEET(S) → ZIP');
    var zip = new window.JSZip();
    var used = {};
    state.outputs.forEach(function (o) {
      var name = o.name, n = 2;
      while (used[name]) { name = baseName(o.name) + '-' + (n++) + '.' + extOf(o.name); }
      used[name] = true;
      zip.file(name, o.blob);
    });
    zip.generateAsync({ type: 'blob' }).then(function (blob) {
      downloadBlob(blob, 'lunscan-bundle.zip');
      setLcd('BUNDLE READY', fmtBytes(blob.size) + ' · ' + state.outputs.length + ' FILE(S)');
    }).catch(function () {
      setLcd('PAPER JAM', 'ZIP FAILED');
      setLeds({ error: true });
    });
  }

  /* ---------------- wiring ---------------- */
  // Desk surface (works even in standby — it's furniture, not electronics).
  document.querySelectorAll('.desk-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      Sound.click();
      document.querySelectorAll('.desk-btn').forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      els.body.setAttribute('data-desk', btn.getAttribute('data-desk-choice'));
    });
  });

  // Power rocker.
  els.power.addEventListener('click', function () {
    Sound.unlock();
    Sound.power();
    state.power = !state.power;
    els.power.classList.toggle('is-on', state.power);
    els.power.setAttribute('aria-checked', state.power ? 'true' : 'false');
    els.body.classList.toggle('power-off', !state.power);
    els.ledPower.classList.toggle('is-lit', state.power);
    document.querySelector('.foot-led-note .led').classList.toggle('is-lit', state.power);
    if (!state.power) {
      state.cancelled = true;
      Sound.whirStop();
      setLeds({});
      setProgress(0);
      setLcd('STANDBY', 'FLIP POWER TO WAKE');
    } else {
      state.cancelled = false;
      setLcd('LUNSCAN READY', '100% LOCAL — OFFLINE SAFE');
    }
    refreshFormats();
  });

  // Tray: click-to-browse + keyboard.
  els.dropZone.addEventListener('click', function (ev) {
    if (ev.target.closest('.sheet-remove')) return;
    if (!state.power || state.converting) return;
    Sound.click();
    els.fileInput.click();
  });
  els.dropZone.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      if (state.power && !state.converting) els.fileInput.click();
    }
  });
  els.fileInput.addEventListener('change', function () {
    addFiles(els.fileInput.files);
    els.fileInput.value = '';
  });

  // Tray: drag & drop.
  ['dragenter', 'dragover'].forEach(function (name) {
    els.dropZone.addEventListener(name, function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (state.power && !state.converting) els.dropZone.classList.add('is-dragging');
    });
  });
  els.dropZone.addEventListener('dragleave', function (ev) {
    if (!els.dropZone.contains(ev.relatedTarget)) els.dropZone.classList.remove('is-dragging');
  });
  els.dropZone.addEventListener('drop', function (ev) {
    ev.preventDefault(); ev.stopPropagation();
    els.dropZone.classList.remove('is-dragging');
    if (!state.power || state.converting) return;
    if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) {
      addFiles(ev.dataTransfer.files);
    }
  });
  ['dragover', 'drop'].forEach(function (name) {
    window.addEventListener(name, function (ev) { ev.preventDefault(); });
  });

  els.clearTrayBtn.addEventListener('click', function () {
    if (state.converting) return;
    Sound.toggle();
    clearTray();
  });

  // Format preset bank.
  els.formatBank.querySelectorAll('.fmt-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      Sound.click();
      state.selectedFormat = btn.getAttribute('data-format');
      setLcd('FORMAT: ' + state.selectedFormat.toUpperCase(), state.files.length + ' PAGE(S) READY');
      refreshFormats();
    });
  });

  // Hardware toggles.
  [els.toggleBW, els.toggleMerge, els.toggleLandscape, els.toggleLetter, els.toggleOCR].forEach(function (t) {
    t.addEventListener('change', function () {
      Sound.toggle();
      var label = t.closest('.hw-toggle').querySelector('[data-side="on"]').textContent;
      setLcd((t.checked ? '' : '') + (t.checked ? 'ON: ' : 'OFF: ') + label,
        state.files.length ? state.files.length + ' PAGE(S) IN TRAY' : '100% LOCAL — OFFLINE SAFE');
      if (t === els.toggleOCR || t === els.toggleMerge) refreshFormats();
      else refreshConvertBtn();
    });
  });
  els.toggleAudio.addEventListener('change', function () {
    Sound.setMuted(!els.toggleAudio.checked);
    if (els.toggleAudio.checked) Sound.toggle();
    setLcd(els.toggleAudio.checked ? 'AUDIO ON' : 'AUDIO MUTED', 'MECHANICAL SOUNDS ' + (els.toggleAudio.checked ? 'ENABLED' : 'SILENCED'));
  });

  // Quality fader.
  els.quality.addEventListener('input', function () {
    els.qualityOut.textContent = els.quality.value + '%';
  });
  els.quality.addEventListener('change', function () { Sound.click(); });

  // Scale preset buttons.
  document.querySelectorAll('.scale-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      Sound.click();
      state.scale = parseFloat(btn.getAttribute('data-scale'));
      document.querySelectorAll('.scale-btn').forEach(function (b) {
        var active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      setLcd('SCALE ' + (state.scale === 1 ? '1×' : '0.5×'), 'APPLIES TO IMAGE OUTPUT');
    });
  });

  els.convertBtn.addEventListener('click', function () {
    Sound.unlock();
    Sound.click();
    runConversion();
  });
  els.bundleBtn.addEventListener('click', bundleZip);
  els.clearOutputsBtn.addEventListener('click', function () {
    Sound.toggle();
    clearOutputs();
    setLeds({});
    setLcd('OUTPUT CLEARED', state.files.length ? state.files.length + ' PAGE(S) STILL IN TRAY' : 'LUNSCAN READY');
  });

  // First-gesture audio unlock (browser autoplay policy).
  window.addEventListener('pointerdown', function () { Sound.unlock(); }, { once: true });
  window.addEventListener('keydown', function () { Sound.unlock(); }, { once: true });

  /* ---------------- init ---------------- */
  setProgress(0);
  renderPending();
  refreshFormats();
  setLcd('LUNSCAN READY', '100% LOCAL — OFFLINE SAFE');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* file:// etc. — fine */ });
    });
  }
})();
