/* LunScan data converter — JSON <-> CSV with a small standards-conscious
   CSV parser (quoted fields, escaped quotes, CRLF) and generator. */
(function (global) {
  'use strict';

  function parseCsv(text) {
    var rows = [], row = [], field = '', inQuotes = false, i, c;
    text = (text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += c;
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field); field = '';
      } else if (c === '\n') {
        row.push(field); field = ''; rows.push(row); row = [];
      } else field += c;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return !(r.length === 1 && r[0] === ''); });
  }

  function csvToJson(text) {
    var rows = parseCsv(text);
    if (!rows.length) return [];
    // Heuristic: first row is a header only if it does not look numeric and
    // the row below it has data. This matches typical spreadsheet exports.
    var first = rows[0];
    var looksHeader = first.some(function (v) { return v.trim() !== '' && isNaN(Number(v)); });
    if (!looksHeader || rows.length === 1) {
      // No header: synthesize column names.
      var heads = first.map(function (_, idx) { return 'col' + (idx + 1); });
      return rows.map(function (r) {
        var obj = {};
        heads.forEach(function (h, idx) { obj[h] = coerce(r[idx]); });
        return obj;
      });
    }
    var headers = first.map(function (v) { return v.trim() || 'col'; });
    return rows.slice(1).map(function (r) {
      var obj = {};
      headers.forEach(function (h, idx) { obj[h] = coerce(r[idx]); });
      return obj;
    });
  }

  function coerce(v) {
    if (v === undefined || v === null) return '';
    var t = String(v).trim();
    if (t === '') return '';
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (t === 'true' || t === 'false') return t === 'true';
    if (t === 'null') return null;
    return v;
  }

  function escapeField(value) {
    if (value === null || value === undefined) return '';
    var s = (typeof value === 'object') ? JSON.stringify(value) : String(value);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function collectKeys(rows) {
    var seen = {}, keys = [];
    rows.forEach(function (row) {
      Object.keys(row).forEach(function (k) {
        if (!seen[k]) { seen[k] = true; keys.push(k); }
      });
    });
    return keys;
  }

  function jsonToCsv(data) {
    var rows;
    if (Array.isArray(data)) rows = data;
    else if (data && typeof data === 'object') rows = [data];
    else rows = [{ value: data }];
    rows = rows.map(function (r) {
      return (r && typeof r === 'object' && !Array.isArray(r)) ? r : { value: r };
    });
    var keys = collectKeys(rows);
    var lines = [keys.map(escapeField).join(',')];
    rows.forEach(function (row) {
      lines.push(keys.map(function (k) { return escapeField(row[k]); }).join(','));
    });
    return lines.join('\r\n') + '\r\n';
  }

  function arrayBufferToText(buffer) {
    return new TextDecoder('utf-8').decode(buffer);
  }

  global.LunScanData = {
    parseCsv: parseCsv,
    csvToJson: csvToJson,
    jsonToCsv: jsonToCsv,
    escapeField: escapeField,

    /** file -> Blob (.csv) */
    jsonFileToCsv: function (file) {
      return file.text().then(function (text) {
        var data;
        try { data = JSON.parse(text); }
        catch (e) { throw new Error('That JSON could not be parsed — check for trailing commas.'); }
        var csv = jsonToCsv(data);
        return new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
      });
    },

    /** file -> Blob (.json) */
    csvFileToJson: function (file) {
      return file.text().then(function (text) {
        var data = csvToJson(text);
        return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      });
    },

    /** Convenience used by the doc pipeline: JSON text -> CSV text. */
    jsonTextToCsv: function (text) { return jsonToCsv(JSON.parse(text)); }
  };
})(window);
