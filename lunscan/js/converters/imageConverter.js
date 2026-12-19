/* LunScan image converter — canvas-based PNG/JPEG/WEBP/BMP/ICO conversion,
   B&W photocopy filter, scaling, quality control, and Image <-> PDF logic. */
(function (global) {
  'use strict';

  var MIME = {
    png: 'image/png', jpeg: 'image/jpeg', jpg: 'image/jpeg',
    webp: 'image/webp', bmp: 'image/bmp', ico: 'image/x-icon'
  };

  function loadImageFromBlob(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { resolve({ img: img, url: url }); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not decode that image.')); };
      img.src = url;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('Canvas export failed.')); }, type, quality);
      } else {
        var dataUrl = canvas.toDataURL(type, quality);
        fetch(dataUrl).then(function (r) { return r.blob(); }).then(resolve, reject);
      }
    });
  }

  /** High-contrast grayscale photocopy filter, applied in place on a canvas. */
  function applyBwPhotocopy(canvas) {
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var w = canvas.width, h = canvas.height;
    if (!w || !h) return canvas;
    var imageData = ctx.getImageData(0, 0, w, h);
    var d = imageData.data;
    for (var i = 0; i < d.length; i += 4) {
      // Luminance, then a contrast/threshold curve for that photocopy look.
      var lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      lum = (lum - 128) * 1.55 + 128;
      lum = lum < 0 ? 0 : (lum > 255 ? 255 : lum);
      d[i] = d[i + 1] = d[i + 2] = lum;
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }

  /** Draw an image onto a fresh canvas at the requested scale. */
  function imageToCanvas(img, scale) {
    var s = scale || 1;
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * s));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * s));
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  /** 24-bit BMP encoder (canvas cannot emit BMP natively). */
  function canvasToBmpBlob(canvas) {
    var w = canvas.width, h = canvas.height;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var imageData = ctx.getImageData(0, 0, w, h);
    var d = imageData.data;
    var rowSize = Math.floor((24 * w + 31) / 32) * 4;
    var pixelBytes = rowSize * h;
    var headerBytes = 14 + 40;
    var buffer = new ArrayBuffer(headerBytes + pixelBytes);
    var view = new DataView(buffer);
    // BITMAPFILEHEADER
    view.setUint8(0, 0x42); view.setUint8(1, 0x4D); // "BM"
    view.setUint32(2, buffer.byteLength, true);
    view.setUint32(10, headerBytes, true);
    view.setUint32(14, 40, true);
    view.setInt32(18, w, true);
    view.setInt32(22, -h, true); // negative = top-down rows
    view.setUint16(26, 1, true);
    view.setUint16(28, 24, true);
    view.setUint32(34, pixelBytes, true);
    var offset = headerBytes;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        view.setUint8(offset++, d[i + 2]); // B
        view.setUint8(offset++, d[i + 1]); // G
        view.setUint8(offset++, d[i]);     // R
      }
      offset += rowSize - w * 3;
    }
    return new Blob([buffer], { type: 'image/bmp' });
  }

  /** Wrap a 64x64 PNG payload in an .ico container. */
  function pngBlobToIco(pngBlob) {
    return pngBlob.arrayBuffer().then(function (pngBytes) {
      var header = new DataView(new ArrayBuffer(6));
      header.setUint16(0, 0, true);
      header.setUint16(2, 1, true); // type: icon
      header.setUint16(4, 1, true); // count
      var entry = new DataView(new ArrayBuffer(16));
      entry.setUint8(0, 64); entry.setUint8(1, 64);
      entry.setUint8(2, 0); entry.setUint8(3, 0);
      entry.setUint16(4, 1, true);
      entry.setUint16(6, 32, true);
      entry.setUint32(8, pngBytes.byteLength, true);
      entry.setUint32(12, 22, true); // header + entry
      return new Blob([header.buffer, entry.buffer, pngBytes], { type: 'image/x-icon' });
    });
  }

  function pageSize(opts) {
    var size = (opts && opts.pageSize === 'letter') ? [612, 792] : [595.28, 841.89]; // Letter / A4 (pt)
    if (opts && opts.landscape) size.reverse();
    return size;
  }

  global.LunScanImage = {
    MIME: MIME,
    loadImageFromBlob: loadImageFromBlob,
    canvasToBlob: canvasToBlob,
    applyBwPhotocopy: applyBwPhotocopy,
    imageToCanvas: imageToCanvas,
    canvasToBmpBlob: canvasToBmpBlob,
    pngBlobToIco: pngBlobToIco,
    pageSize: pageSize,

    /**
     * Convert one image File/Blob to the target raster format.
     * opts: {quality:0..1, scale:1|0.5, bwPhotocopy:boolean}
     */
    convertImage: function (file, target, opts) {
      opts = opts || {};
      target = (target === 'jpg') ? 'jpeg' : target;
      return loadImageFromBlob(file).then(function (loaded) {
        try {
          var canvas = imageToCanvas(loaded.img, opts.scale || 1);
          if (opts.bwPhotocopy) applyBwPhotocopy(canvas);
          if (target === 'bmp') return canvasToBmpBlob(canvas);
          if (target === 'ico') {
            var icoCanvas = document.createElement('canvas');
            icoCanvas.width = 64; icoCanvas.height = 64;
            icoCanvas.getContext('2d').drawImage(canvas, 0, 0, 64, 64);
            return canvasToBlob(icoCanvas, 'image/png').then(pngBlobToIco);
          }
          var mime = MIME[target] || 'image/png';
          // PNG ignores quality; JPEG flattens onto white first.
          if (target === 'jpeg') {
            var flat = document.createElement('canvas');
            flat.width = canvas.width; flat.height = canvas.height;
            var fctx = flat.getContext('2d');
            fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 0, flat.width, flat.height);
            fctx.drawImage(canvas, 0, 0);
            canvas = flat;
          }
          return canvasToBlob(canvas, mime, opts.quality != null ? opts.quality : 0.92);
        } finally {
          URL.revokeObjectURL(loaded.url);
        }
      });
    },

    /** Embed one image (already a canvas conversion) into a PDF page. */
    embedImageOnPage: function (pdfLibDoc, imgBytes, imgMime, imgW, imgH, opts) {
      return (imgMime === 'image/png'
        ? pdfLibDoc.embedPng(imgBytes)
        : pdfLibDoc.embedJpg(imgBytes)).then(function (embedded) {
        var size = pageSize(opts), pw = size[0], ph = size[1];
        var page = pdfLibDoc.addPage([pw, ph]);
        var margin = 36;
        var availW = pw - margin * 2, availH = ph - margin * 2;
        var ratio = Math.min(availW / imgW, availH / imgH);
        var w = imgW * ratio, h = imgH * ratio;
        page.drawImage(embedded, {
          x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h
        });
        return page;
      });
    },

    /**
     * One or more image files -> a single PDF (collated).
     * opts: {landscape, pageSize:'a4'|'letter', bwPhotocopy, scale}
     */
    imagesToPdf: function (files, opts) {
      if (!global.PDFLib) return Promise.reject(new Error('PDF library failed to load. Check your connection and retry.'));
      opts = opts || {};
      var PDFDocument = global.PDFLib.PDFDocument;
      return PDFDocument.create().then(function (pdfDoc) {
        var chain = Promise.resolve();
        files.forEach(function (file) {
          chain = chain.then(function () {
            return loadImageFromBlob(file).then(function (loaded) {
              try {
                var canvas = imageToCanvas(loaded.img, opts.scale || 1);
                if (opts.bwPhotocopy) applyBwPhotocopy(canvas);
                return canvasToBlob(canvas, 'image/jpeg', 0.92).then(function (blob) {
                  return blob.arrayBuffer().then(function (buf) {
                    return global.LunScanImage.embedImageOnPage(
                      pdfDoc, buf, 'image/jpeg', canvas.width, canvas.height, opts);
                  });
                });
              } finally { URL.revokeObjectURL(loaded.url); }
            });
          });
        });
        return chain.then(function () { return pdfDoc.save(); }).then(function (bytes) {
          return new Blob([bytes], { type: 'application/pdf' });
        });
      });
    },

    /** Embed images as pages into an existing pdf-lib document (used by merge). */
    imagesToPdfInto: function (pdfLibDoc, files, opts) {
      opts = opts || {};
      var chain = Promise.resolve();
      files.forEach(function (file) {
        chain = chain.then(function () {
          return loadImageFromBlob(file).then(function (loaded) {
            try {
              var canvas = imageToCanvas(loaded.img, opts.scale || 1);
              if (opts.bwPhotocopy) applyBwPhotocopy(canvas);
              return canvasToBlob(canvas, 'image/jpeg', 0.92).then(function (blob) {
                return blob.arrayBuffer().then(function (buf) {
                  return global.LunScanImage.embedImageOnPage(
                    pdfLibDoc, buf, 'image/jpeg', canvas.width, canvas.height, opts);
                });
              });
            } finally { URL.revokeObjectURL(loaded.url); }
          });
        });
      });
      return chain;
    },

    /** OCR a single image blob to plain text (used for image -> txt/docx). */
    ocrImageBlob: function (blob, onProgress) {
      if (!global.Tesseract) return Promise.reject(new Error('OCR engine failed to load.'));
      return global.Tesseract.recognize(blob, 'eng', {
        logger: function (m) {
          if (onProgress && m.status === 'recognizing text') onProgress(Math.round((m.progress || 0) * 100));
        }
      }).then(function (result) { return result.data.text; });
    }
  };
})(window);
