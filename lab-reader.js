/* خواندنِ عکس یا PDF برگه روی خود گوشی. PDF با pdf.js (کنار همین فایل) و عکس با Tesseract.js خوانده می‌شود.
   موتور Tesseract بار اول از jsDelivr دانلود و روی گوشی نگه داشته می‌شود؛ خودِ برگه هیچ‌جا فرستاده نمی‌شود. */
var LabReader = (function () {
'use strict';
var SIDE = 2400, MAX_PAGES = 10, SMALL_AFTER = 3, SMALL_SIDE = 1600, MAX_AGAIN = 12;
var TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
var L = LabCore, loading = null;

function fail(code) { var e = new Error(code); e.code = code; return e; }
function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function pen(c) { return c.getContext('2d', { willReadFrequently: true }); }
function blank(w, h) { var c = canvas(w, h), x = pen(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c; }

function library() {
  if (window.Tesseract) return Promise.resolve();
  if (!loading) loading = new Promise(function (ok, no) {
    var s = document.createElement('script');
    s.src = TESSERACT; s.crossOrigin = 'anonymous';
    s.onload = ok;
    s.onerror = function () { loading = null; s.remove(); no(fail('engine')); };
    document.head.appendChild(s);
  });
  return loading;
}
function engine() {
  return library().then(function () { return window.Tesseract.createWorker('eng'); })
    .then(function (w) { return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' }).then(function () { return w; }); })
    .catch(function () { throw fail('engine'); });
}

/* عکس کمی کج است: پیش از ساختن سطرها با شیبِ معمولِ خط‌ها راست می‌شود */
function words(data) {
  var lines = [];
  (data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { lines.push(l); }); }); });
  if (!lines.length) lines = data.lines || [];
  var slants = lines.filter(function (l) { return l.baseline && l.baseline.x1 - l.baseline.x0 > 60; })
    .map(function (l) { return Math.atan2(l.baseline.y1 - l.baseline.y0, l.baseline.x1 - l.baseline.x0); }).sort(function (a, b) { return a - b; });
  var angle = slants.length ? slants[Math.floor(slants.length / 2)] : 0, cos = Math.cos(angle), sin = Math.sin(angle), out = [];
  lines.forEach(function (l) {
    var found = (l.words || []).filter(function (w) { return w.text && w.text.trim() && !/^[|_\[\]—=~.\-]+$/.test(w.text.trim()) || /^[-–—~]$/.test((w.text || '').trim()); });
    // بلندیِ حرف‌ها در یک سطر یکی گرفته می‌شود تا خط‌تیره و نقطه سطر را جدا نکند
    var tall = found.map(function (w) { return w.bbox.y1 - w.bbox.y0; }).sort(function (a, b) { return a - b; });
    var height = tall.length ? tall[Math.floor(tall.length * 0.75)] : 0;
    var mid = found.filter(function (w) { return w.bbox.y1 - w.bbox.y0 >= height * 0.6; });
    found.forEach(function (w) {
      var box = w.bbox, x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2;
      if (box.y1 - box.y0 < height * 0.6 && mid.length) y = mid.reduce(function (s, m) { return s + (m.bbox.y0 + m.bbox.y1) / 2 - sin / (cos || 1) * ((m.bbox.x0 + m.bbox.x1) / 2 - x); }, 0) / mid.length;
      out.push({ text: w.text.trim(), x: x * cos + y * sin, y: y * cos - x * sin, height: Math.max(height, 1), box: { left: box.x0, top: box.y0, right: box.x1, bottom: box.y1 } });
    });
  });
  return out;
}
function recognize(worker, picture) {
  return worker.recognize(picture, {}, { blocks: true, text: true }).then(function (r) { return words(r.data); });
}

/* ---------- تصویرهای کمکی ---------- */
function greyOf(source, channel) {
  var d = pen(source).getImageData(0, 0, source.width, source.height).data, g = new Uint8ClampedArray(source.width * source.height);
  for (var i = 0, p = 0; i < g.length; i++, p += 4) g[i] = channel === undefined ? (d[p] * 30 + d[p + 1] * 59 + d[p + 2] * 11) / 100 : d[p + channel];
  return g;
}
function fromGrey(g, w, h) {
  var c = canvas(w, h), x = pen(c), img = x.createImageData(w, h), d = img.data;
  for (var i = 0, p = 0; i < g.length; i++, p += 4) { d[p] = d[p + 1] = d[p + 2] = g[i]; d[p + 3] = 255; }
  x.putImageData(img, 0, 0);
  return c;
}
function contrasted(source, channel) {
  var g = greyOf(source, channel);
  for (var i = 0; i < g.length; i++) g[i] = g[i] * 1.6 - 76.8;
  return fromGrey(g, source.width, source.height);
}
function filtered(source, filter) { return fromGrey(filter(greyOf(source), source.width, source.height), source.width, source.height); }
function inks(source) {
  var d = pen(source).getImageData(0, 0, source.width, source.height).data, red = 0, blue = 0, w = source.width;
  for (var y = 0; y < source.height; y += 4) for (var x = 0; x < w; x += 4) {
    var p = (y * w + x) * 4, r = d[p], g = d[p + 1], b = d[p + 2];
    if (r - Math.max(g, b) > 60) red++;
    if (b - r > 45 && b - g > 15) blue++;
  }
  return [red > 20, blue > 20];
}

/* ردیفی که بی‌نتیجه یا مشکوک است بریده، بزرگ و دوباره خوانده می‌شود */
function enlarged(page, line) {
  var pad = Math.floor((line.bottom - line.top) / 3);
  var left = Math.min(Math.max(line.left - pad * 3, 0), page.width - 1), top = Math.min(Math.max(line.top - pad, 0), page.height - 1);
  var width = Math.min(Math.max(line.right + pad * 3 - left, 1), page.width - left), height = Math.min(Math.max(line.bottom + pad - top, 1), page.height - top);
  var k = Math.max(Math.min(3, 3600 / width), 1), out = blank(width * k + 80, height * k + 80);
  pen(out).drawImage(page, left, top, width, height, 40, 40, width * k, height * k);
  return out;
}
async function again(worker, page, rows, readings) {
  var values = {};
  rows.forEach(function (f) { if (f.row.value !== null) values[f.row.test.id] = f.row.value; });
  var doubts = L.cbc(values), left = MAX_AGAIN, out = [];
  for (var i = 0; i < rows.length; i++) {
    var old = rows[i], row = old.row;
    var poor = (row.value === null && row.positive === null && row.text === '') || row.disputed || L.looksMisread(row.value, row.low, row.high) || row.test.id in doubts;
    if (!poor || left === 0) { out.push(old); continue; }
    left--;
    var strip = enlarged(page, old.line), views = [strip, contrasted(strip), filtered(strip, L.blackWhite)], closer = [];
    for (var v = 0; v < views.length; v++) L.foundIn(await recognize(worker, views[v])).forEach(function (f) { if (f.row.test.id === row.test.id) closer.push(f.row); });
    if (!closer.length) { out.push(old); continue; }
    var earlier = readings.filter(function (f) { return f.row.test.id === row.test.id && Math.abs(f.line.top - old.line.top) < old.line.bottom - old.line.top; }).map(function (f) { return f.row; });
    out.push(Object.assign({}, old, { row: L.settledCloseUp(L.merge(earlier.concat(closer)), closer) }));
  }
  return out;
}
async function readPicture(worker, picture, tick) {
  var has = inks(picture);
  var views = [function () { return picture; }, function () { return contrasted(picture); }, function () { return filtered(picture, L.blackWhite); }, function () { return filtered(picture, L.bold); }];
  if (has[0]) views.push(function () { return contrasted(picture, 0); });
  if (has[1]) views.push(function () { return contrasted(picture, 2); });
  var first = [], readings = [];
  for (var i = 0; i < views.length; i++) {
    tick('خواندن ' + (i + 1) + ' از ' + views.length);
    var w = await recognize(worker, views[i]());
    if (i === 0) first = w;
    readings = readings.concat(L.foundIn(w));
  }
  var m = L.mergeReadings(readings);
  tick('بررسی سطرهای مشکوک');
  return { found: await again(worker, picture, m.merged, m.named), first: first };
}

/* ---------- PDF ---------- */
function pdfWords(content, viewport, lib) {
  var out = [];
  content.items.forEach(function (item) {
    if (!item.str || !item.str.trim()) return;
    var t = lib.Util.transform(viewport.transform, item.transform);
    var height = Math.hypot(t[2], t[3]);
    if (Math.abs(t[1]) > Math.abs(t[0]) * 0.2) return;
    var width = item.width * viewport.scale, each = width / item.str.length, base = t[5];
    // مثل نسخهٔ اندروید، حرف‌های فارسی به ترتیبی که دیده می‌شوند (چپ به راست) کنار هم گذاشته می‌شوند
    var seen = item.dir === 'rtl' ? Array.from(item.str).reverse().join('') : item.str;
    var re = /\S+/g, m;
    while ((m = re.exec(seen))) out.push({ text: m[0], left: t[4] + m.index * each, right: t[4] + (m.index + m[0].length) * each, base: base, h: height * 0.72, head: m.index === 0, tail: m.index + m[0].length === seen.length });
  });
  // تکه‌هایی که PDF جدا نوشته ولی یک واژه‌اند به هم می‌چسبند
  out.sort(function (a, b) { return Math.abs(a.base - b.base) > 2 ? a.base - b.base : a.left - b.left; });
  var joined = [];
  out.forEach(function (w) {
    var last = joined[joined.length - 1];
    if (last && last.tail && w.head && Math.abs(last.base - w.base) <= 2 && w.left - last.right < w.h * 0.18 && w.left - last.right > -w.h * 0.3) {
      last.text += w.text; last.right = w.right; last.tail = w.tail;
    } else joined.push(w);
  });
  return joined.map(function (w) {
    return { text: w.text, x: (w.left + w.right) / 2, y: w.base - w.h / 2, height: w.h, box: { left: Math.round(w.left), top: Math.round(w.base - w.h), right: Math.round(w.right), bottom: Math.round(w.base) } };
  });
}
var pdfLib = null;
function pdfjs() {
  if (!pdfLib) pdfLib = import('./pdf.min.mjs').then(function (lib) { lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs'; return lib; })
    .catch(function (e) { pdfLib = null; throw e; });
  return pdfLib;
}

/* ---------- عکس ---------- */
async function photo(file) {
  var img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    img = await new Promise(function (ok, no) {
      var i = new Image(), url = URL.createObjectURL(file);
      i.onload = function () { URL.revokeObjectURL(url); ok(i); };
      i.onerror = function () { URL.revokeObjectURL(url); no(fail('picture')); };
      i.src = url;
    });
  }
  var k = SIDE / Math.max(img.width, img.height), c = blank(img.width * k, img.height * k), x = pen(c);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  if (img.close) img.close();
  return c;
}
function shrink(page) {
  var k = SMALL_SIDE / Math.max(page.picture.width, page.picture.height);
  if (k >= 1) return page;
  var c = canvas(page.picture.width * k, page.picture.height * k);
  pen(c).drawImage(page.picture, 0, 0, c.width, c.height);
  var small = function (b) { return { left: Math.round(b.left * k), top: Math.round(b.top * k), right: Math.round(b.right * k), bottom: Math.round(b.bottom * k) }; };
  return Object.assign({}, page, { picture: c, found: page.found.map(function (f) { return Object.assign({}, f, { line: small(f.line), label: small(f.label) }); }) });
}

/* [{picture, found, header, unread}] */
async function read(file, progress) {
  var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  var worker = null, doc = null, lib = null, seen = new Set(), pages = [];
  var need = async function () { if (!worker) { progress('آماده‌کردن موتور خواندن (بار اول کمی طول می‌کشد)'); worker = await engine(); } return worker; };
  try {
    var total = 1;
    if (isPdf) {
      lib = await pdfjs();
      try { doc = await lib.getDocument({ data: await file.arrayBuffer(), wasmUrl: './', isEvalSupported: false }).promise; }
      catch (e) { throw fail(e && e.name === 'PasswordException' ? 'password' : 'pdf'); }
      total = doc.numPages;
    }
    var count = Math.min(total, MAX_PAGES);
    for (var n = 0; n < count; n++) {
      var say = (function (n) { return function (t) { progress((count > 1 ? 'صفحهٔ ' + (n + 1) + ' از ' + count + ' · ' : '') + t); }; })(n);
      say('باز کردن برگه');
      var picture, written = [];
      if (isPdf) {
        var p = await doc.getPage(n + 1), base = p.getViewport({ scale: 1 });
        var viewport = p.getViewport({ scale: SIDE / Math.max(base.width, base.height) });
        picture = blank(viewport.width, viewport.height);
        await p.render({ canvas: picture, canvasContext: pen(picture), viewport: viewport }).promise;
        if (p.rotate === 0) written = pdfWords(await p.getTextContent(), viewport, lib);
      } else picture = await photo(file);
      var page;
      var exact = L.exactRows(written);
      if (exact.length) {
        var head = L.readHeader(L.rows(written));
        page = { picture: picture, found: exact, header: head };
      } else {
        var got = await readPicture(await need(), picture, say);
        page = { picture: picture, found: got.found, header: L.headerOr(L.readHeader(L.rows(written)), L.readHeader(L.rows(got.first))) };
      }
      page.found = page.found.filter(function (f) { if (seen.has(f.row.test.id)) return false; seen.add(f.row.test.id); return true; });
      page.unread = n === 0 && total > count ? total - count : 0;
      pages.push(count > SMALL_AFTER ? shrink(page) : page);
    }
    return pages;
  } finally {
    if (worker) worker.terminate();
    if (doc) doc.loadingTask.destroy();
  }
}
return { read: read, MAX_PAGES: MAX_PAGES };
})();
